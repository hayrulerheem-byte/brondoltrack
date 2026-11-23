/*
  BrondolTrack – Pengawal Roller Pengutip Brondolan (ESP32)
  AGR675 Innovation Project – prototaip
  ------------------------------------------------------------------
  Protokol BLE: Nordic UART Service (NUS), mesej teks diakhiri '\n'
    Service : 6e400001-b5a3-f393-e0a9-e50e24dcca9e
    RX      : 6e400002-...  (telefon -> ESP32, WRITE)
    TX      : 6e400003-...  (ESP32 -> telefon, NOTIFY)

  Arahan diterima (dari app):
    ON | OFF | SPD:0-100 | DIR:F | DIR:R | TARE | STATUS
  Data dihantar (ke app, setiap 1 s):
    BAT:<0-100>  BIN:<0-100>  KG:<x.xx>  FULL:<0|1>  MOTOR:<ON|OFF>

  Perkakasan (cadangan):
    - ESP32 DevKit V1
    - Pemacu motor BTS7960 (RPWM=GPIO25, LPWM=GPIO26, R_EN+L_EN=GPIO27)
    - Motor DC bergear 12V (pemutar roller)
    - Load cell 50kg + HX711 (DT=GPIO16, SCK=GPIO4)  -> berat brondolan dalam tong
    - Sensor ultrasonik kalis air JSN-SR04T (TRIG=GPIO5, ECHO=GPIO18) -> paras tong
    - Pembahagi voltan bateri 12V -> GPIO34 (cth. 100k / 22k)
  Pustaka: "HX711" oleh Bogdan Necula (Library Manager).
  Diuji secara logik untuk ESP32 Arduino core 2.x / 3.x (belum diuji pada perkakasan).
*/
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>
#include "HX711.h"

#define SERVICE_UUID "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
#define RX_UUID      "6e400002-b5a3-f393-e0a9-e50e24dcca9e"
#define TX_UUID      "6e400003-b5a3-f393-e0a9-e50e24dcca9e"

// ---- Pin ----
const int PIN_RPWM = 25, PIN_LPWM = 26, PIN_EN = 27;
const int PIN_HX_DT = 16, PIN_HX_SCK = 4;
const int PIN_TRIG = 5, PIN_ECHO = 18;
const int PIN_BAT = 34;

// ---- Kalibrasi (ubah ikut prototaip sebenar) ----
const float HX_SCALE      = 21000.0;  // faktor kalibrasi load cell (unit mentah per kg)
const float BIN_EMPTY_CM  = 39.0;     // jarak sensor ke dasar tong kosong (JSN-SR04T min. range; blueprint helaian 3)
const float BIN_FULL_CM   = 27.0;     // jarak bila tong penuh (elak zon mati sensor; blueprint helaian 3)
const float BAT_DIVIDER   = (100.0 + 22.0) / 22.0;
const float BAT_MIN_V = 11.0, BAT_MAX_V = 12.7; // bateri asid-plumbum / LiFePO4 12V (anggaran)

HX711 scale;
BLECharacteristic *txChar;
bool deviceConnected = false;
bool motorOn = false;
int  speedPct = 60;
char dir = 'F';
bool binFull = false;
String rxBuf;

void applyMotor() {
  int duty = motorOn ? map(speedPct, 0, 100, 0, 255) : 0;
  digitalWrite(PIN_EN, motorOn ? HIGH : LOW);
  if (dir == 'F') { analogWrite(PIN_RPWM, duty); analogWrite(PIN_LPWM, 0); }
  else            { analogWrite(PIN_RPWM, 0);    analogWrite(PIN_LPWM, duty); }
}

void notify(const String &msg) {
  if (!deviceConnected) return;
  String m = msg + "\n";
  txChar->setValue((uint8_t*)m.c_str(), m.length());
  txChar->notify();
  delay(5);
}

void handleCommand(String cmd) {
  cmd.trim(); cmd.toUpperCase();
  if (cmd == "ON") {
    if (binFull) { notify("FULL:1"); notify("MOTOR:OFF"); return; } // keselamatan: jangan hidup bila tong penuh
    motorOn = true;
  } else if (cmd == "OFF") motorOn = false;
  else if (cmd.startsWith("SPD:")) speedPct = constrain(cmd.substring(4).toInt(), 0, 100);
  else if (cmd == "DIR:F") dir = 'F';
  else if (cmd == "DIR:R") dir = 'R';
  else if (cmd == "TARE") { scale.tare(); binFull = false; }
  // STATUS: dijawab oleh sendStatus() di bawah
  applyMotor();
  notify(String("MOTOR:") + (motorOn ? "ON" : "OFF"));
}

class ServerCB : public BLEServerCallbacks {
  void onConnect(BLEServer *s) override { deviceConnected = true; }
  void onDisconnect(BLEServer *s) override {
    deviceConnected = false;
    motorOn = false; applyMotor();          // keselamatan: henti motor bila sambungan putus
    BLEDevice::startAdvertising();
  }
};

class RxCB : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic *c) override {
    String v = String(c->getValue().c_str());   // serasi core 2.x (std::string) & 3.x (String)
    rxBuf += v;
    int nl;
    while ((nl = rxBuf.indexOf('\n')) >= 0) { handleCommand(rxBuf.substring(0, nl)); rxBuf = rxBuf.substring(nl + 1); }
    if (rxBuf.length() > 0 && rxBuf.length() < 12 && v.indexOf('\n') < 0) { handleCommand(rxBuf); rxBuf = ""; }
  }
};

float readBinDistanceCm() {
  digitalWrite(PIN_TRIG, LOW); delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH); delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);
  long us = pulseIn(PIN_ECHO, HIGH, 30000);
  return us == 0 ? BIN_EMPTY_CM : us * 0.0343 / 2.0;
}

int readBatteryPct() {
  float v = analogReadMilliVolts(PIN_BAT) / 1000.0 * BAT_DIVIDER;
  return constrain((int)((v - BAT_MIN_V) / (BAT_MAX_V - BAT_MIN_V) * 100), 0, 100);
}

void sendStatus() {
  float kg = scale.is_ready() ? max(0.0f, (float)scale.get_units(3)) : 0;
  float d = readBinDistanceCm();
  int bin = constrain((int)((BIN_EMPTY_CM - d) / (BIN_EMPTY_CM - BIN_FULL_CM) * 100), 0, 100);
  bool full = bin >= 95;
  if (full && !binFull && motorOn) { motorOn = false; applyMotor(); }  // henti automatik bila penuh
  binFull = full;
  notify("BAT:" + String(readBatteryPct()));
  notify("BIN:" + String(bin));
  notify("KG:" + String(kg, 2));
  notify(String("FULL:") + (binFull ? "1" : "0"));
  notify(String("MOTOR:") + (motorOn ? "ON" : "OFF"));
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_EN, OUTPUT); pinMode(PIN_RPWM, OUTPUT); pinMode(PIN_LPWM, OUTPUT);
  pinMode(PIN_TRIG, OUTPUT); pinMode(PIN_ECHO, INPUT);
  applyMotor();

  scale.begin(PIN_HX_DT, PIN_HX_SCK);
  scale.set_scale(HX_SCALE);
  scale.tare();

  BLEDevice::init("BrondolTrack");
  BLEServer *server = BLEDevice::createServer();
  server->setCallbacks(new ServerCB());
  BLEService *svc = server->createService(SERVICE_UUID);
  txChar = svc->createCharacteristic(TX_UUID, BLECharacteristic::PROPERTY_NOTIFY);
  txChar->addDescriptor(new BLE2902());
  BLECharacteristic *rx = svc->createCharacteristic(RX_UUID, BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR);
  rx->setCallbacks(new RxCB());
  svc->start();
  BLEAdvertising *adv = BLEDevice::getAdvertising();
  adv->addServiceUUID(SERVICE_UUID);
  adv->setScanResponse(true);
  BLEDevice::startAdvertising();
  Serial.println("BrondolTrack sedia – menunggu sambungan BLE");
}

unsigned long lastTick = 0;
void loop() {
  if (millis() - lastTick >= 1000) { lastTick = millis(); sendStatus(); }
}
