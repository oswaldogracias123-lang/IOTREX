/*
  ============================================================
       SMART FARMING ASSISTANT
       ESP32-S3 — COMPLETE MERGED MAIN FIRMWARE
  ============================================================

  FEATURES:
  - Water pH Sensor             ADS1115 A0
  - TDS Sensor                  ADS1115 A1
  - Turbidity Sensor            ADS1115 A2
  - Soil Moisture Sensor        ADS1115 A3
  - Ultrasonic Tank Level       HC-SR04
  - Temperature / Humidity      DHT22
  - Gas / Smoke Detection       MQ-2
  - Rain Detection              Analog Rain Sensor
  - Ambient Light               BH1750
  - Water Pump                  GPIO 17
  - Light Relay                 GPIO 1

  CONTROL:
  - Pump AUTO / MANUAL
  - Light AUTO / MANUAL
  - Serial manual commands
  - Tank safety interlock
  - Invalid sensor protection

  RELAYS:
  Active LOW: LOW = ON, HIGH = OFF
  ============================================================
*/

#include <Arduino.h>
#include <Wire.h>
#include <Adafruit_ADS1X15.h>
#include <DHT.h>
#include <BH1750.h>

// ============================================================
// 1. GPIO CONFIGURATION
// ============================================================

// DHT22
#define DHT_PIN 4
#define DHT_TYPE DHT22

// MQ-2
#define MQ2_PIN 10

// Rain Sensor
#define RAIN_PIN 45

// HC-SR04
#define TRIG_PIN 5
#define ECHO_PIN 18

// Relays
#define PUMP_RELAY_PIN 17
#define LIGHT_RELAY_PIN 1

// I2C
#define I2C_SDA 40
#define I2C_SCL 41

// ============================================================
// 2. SENSOR OBJECTS
// ============================================================

Adafruit_ADS1115 ads;
DHT dht(DHT_PIN, DHT_TYPE);
BH1750 lightMeter;

// ============================================================
// 3. RELAY CONFIGURATION
// ============================================================

#define RELAY_ON LOW
#define RELAY_OFF HIGH

bool pumpState = false;
bool lightState = false;

enum ControlMode {
  AUTO_MODE,
  MANUAL_MODE
};

ControlMode pumpMode = AUTO_MODE;
ControlMode lightMode = AUTO_MODE;

// Manual commands
bool manualPumpRequest = false;
bool manualLightRequest = false;

// ============================================================
// 4. SENSOR VARIABLES
// ============================================================

// Water
float waterPH = 0;
float tdsPPM = 0;
float turbidityADC = 0;
String turbidityStatus = "UNKNOWN";

// Soil
float soilMoisture = 0;
int soilRaw = 0;
String soilStatus = "UNKNOWN";

// Tank
float tankDistance = -1;
float tankLevel = 0;

// Atmospheric
float temperature = NAN;
float humidity = NAN;
String temperatureStatus = "INVALID";

int mq2Raw = 0;
String mq2Status = "UNKNOWN";

int rainRaw = 0;
String rainStatus = "UNKNOWN";

float lightLux = -1;
bool lightSensorValid = false;

// ADC validity
bool adsValid = false;
bool dhtValid = false;
bool tankValid = false;

// Water temperature used by TDS compensation.
// Replace with an actual water-temperature sensor when available.
const float WATER_TEMP_C = 25.0;

// Tank safety threshold
const float MIN_TANK_LEVEL = 5.0;

// ============================================================
// 5. TIMERS
// ============================================================

unsigned long lastDHTRead = 0;
unsigned long lastAnalogRead = 0;
unsigned long lastLightRead = 0;
unsigned long lastTankRead = 0;
unsigned long lastSerialPrint = 0;

const unsigned long DHT_INTERVAL = 2000;
const unsigned long ANALOG_INTERVAL = 500;
const unsigned long LIGHT_INTERVAL = 500;
const unsigned long TANK_INTERVAL = 500;
const unsigned long SERIAL_INTERVAL = 2000;

// ============================================================
// 6. LIGHT AUTOMATIC CONTROL STATE
// ============================================================

bool lightCycleActive = false;
bool lightCycleCompleted = false;

// ============================================================
// 7. RELAY FUNCTIONS
// ============================================================

void setPump(bool state) {

  pumpState = state;

  digitalWrite(
    PUMP_RELAY_PIN,
    state ? RELAY_ON : RELAY_OFF
  );
}

void setLight(bool state) {

  lightState = state;

  digitalWrite(
    LIGHT_RELAY_PIN,
    state ? RELAY_ON : RELAY_OFF
  );
}

// ============================================================
// 8. TEMPERATURE CLASSIFICATION
// ============================================================

void classifyTemperature() {

  if (!dhtValid || isnan(temperature)) {

    temperatureStatus = "INVALID";
    return;
  }

  if (temperature < 25.0) {

    temperatureStatus = "COLD";

  } else if (temperature <= 32.0) {

    temperatureStatus = "MODERATE";

  } else {

    temperatureStatus = "VERY HOT";
  }
}

// ============================================================
// 9. MQ-2 CLASSIFICATION
// ============================================================

void classifyGas() {

  if (mq2Raw <= 2400) {

    mq2Status = "NORMAL / OPTIMAL";

  } else if (mq2Raw <= 3200) {

    mq2Status = "WARNING";

  } else {

    mq2Status = "HIGH / DANGER";
  }
}

// ============================================================
// 10. SOIL MOISTURE CALIBRATION
// ============================================================

void calculateSoilMoisture() {

  if (!adsValid) {

    soilStatus = "INVALID";
    soilMoisture = 0;
    return;
  }

  if (soilRaw <= 0) {

    soilMoisture = 0;

  } else if (soilRaw <= 10) {

    soilMoisture = 5;

  } else if (soilRaw <= 500) {

    soilMoisture = 30;

  } else if (soilRaw <= 1641) {

    soilMoisture =
      31.0 +
      ((soilRaw - 501.0) * 68.0) / 1140.0;

  } else {

    soilMoisture = 100;
  }

  if (soilRaw <= 500) {

    soilStatus = "DRY";

  } else if (soilMoisture < 100) {

    soilStatus = "MOIST";

  } else {

    soilStatus = "WET";
  }
}

// ============================================================
// 11. WATER pH CALCULATION
// ============================================================

void calculatePH() {

  if (!adsValid) {
    waterPH = NAN;
    return;
  }

  int16_t raw = ads.readADC_SingleEnded(0);

  float voltage = ads.computeVolts(raw);

  waterPH =
    7.00 + ((1.784 - voltage) / 0.05916);

  waterPH = constrain(waterPH, 0.0, 14.0);
}

// ============================================================
// 12. TDS CALCULATION
// ============================================================

void calculateTDS() {

  if (!adsValid) {
    tdsPPM = NAN;
    return;
  }

  int16_t raw = ads.readADC_SingleEnded(1);

  float voltage = ads.computeVolts(raw);

  if (voltage < 0) {
    voltage = 0;
  }

  float compensation =
    1.0 + 0.02 * (WATER_TEMP_C - 25.0);

  if (compensation <= 0) {
    tdsPPM = NAN;
    return;
  }

  float compensatedVoltage =
    voltage / compensation;

  tdsPPM =
    (
      133.42 * pow(compensatedVoltage, 3)
      -
      255.86 * pow(compensatedVoltage, 2)
      +
      857.39 * compensatedVoltage
    ) * 0.5;

  if (tdsPPM < 0) {
    tdsPPM = 0;
  }
}

// ============================================================
// 13. TURBIDITY CLASSIFICATION
// ============================================================

void calculateTurbidity() {

  if (!adsValid) {
    turbidityStatus = "INVALID";
    return;
  }

  int16_t raw = ads.readADC_SingleEnded(2);

  turbidityADC = max(0, (int)raw);

  if (turbidityADC <= 800) {

    turbidityStatus = "VERY TURBID";

  } else if (turbidityADC <= 1600) {

    turbidityStatus = "TURBID";

  } else if (turbidityADC <= 2400) {

    turbidityStatus = "SLIGHTLY TURBID";

  } else if (turbidityADC <= 3200) {

    turbidityStatus = "CLEAR";

  } else {

    turbidityStatus = "VERY CLEAR";
  }
}

// ============================================================
// 14. ULTRASONIC TANK LEVEL
// ============================================================

void calculateTankLevel() {

  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);

  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);

  digitalWrite(TRIG_PIN, LOW);

  unsigned long duration =
    pulseIn(ECHO_PIN, HIGH, 30000);

  if (duration == 0) {

    tankValid = false;
    tankDistance = -1;
    tankLevel = 0;

    return;
  }

  tankDistance =
    (duration * 0.0343) / 2.0;

  if (tankDistance > 400 || tankDistance < 0.5) {

    tankValid = false;
    tankLevel = 0;

    return;
  }

  tankValid = true;

  tankLevel =
    ((30.0 - tankDistance) / 28.0) * 100.0;

  tankLevel = constrain(tankLevel, 0.0, 100.0);
}

// ============================================================
// 15. DHT22 READING
// ============================================================

void readDHT() {

  float newTemperature = dht.readTemperature();
  float newHumidity = dht.readHumidity();

  if (isnan(newTemperature) || isnan(newHumidity)) {

    dhtValid = false;

    temperatureStatus = "INVALID";

    return;
  }

  temperature = newTemperature;
  humidity = newHumidity;

  dhtValid = true;

  classifyTemperature();
}

// ============================================================
// 16. MQ-2 READING
// ============================================================

void readMQ2() {

  mq2Raw = analogRead(MQ2_PIN);

  classifyGas();
}

// ============================================================
// 17. RAIN SENSOR
// ============================================================

void readRain() {

  rainRaw = analogRead(RAIN_PIN);

  if (rainRaw < 3500) {

    rainStatus = "RAIN DETECTED";

  } else {

    rainStatus = "NO RAIN";
  }
}

// ============================================================
// 18. BH1750 LIGHT SENSOR
// ============================================================

void readLightSensor() {

  float lux = lightMeter.readLightLevel();

  if (isnan(lux) || lux < 0 || lux > 65535) {

    lightSensorValid = false;
    lightLux = -1;

    return;
  }

  lightLux = lux;
  lightSensorValid = true;
}

// ============================================================
// 19. ADS1115 SENSOR READING
// ============================================================

void readADCSensors() {

  calculatePH();

  calculateTDS();

  calculateTurbidity();

  int16_t rawSoil =
    ads.readADC_SingleEnded(3);

  soilRaw = max(0, (int)rawSoil);

  calculateSoilMoisture();
}

// ============================================================
// 20. TANK SAFETY
// ============================================================

bool tankSafetyOK() {

  if (!tankValid) {
    return false;
  }

  if (tankLevel <= MIN_TANK_LEVEL) {
    return false;
  }

  return true;
}

// ============================================================
// 21. LIGHT AUTOMATIC CONTROL
// ============================================================

void automaticLightControl() {

  if (!lightSensorValid) {

    setLight(false);

    lightCycleActive = false;

    return;
  }

  // Wait for exactly 0 lux to start a new cycle.
  if (!lightCycleActive && !lightCycleCompleted) {

    if (lightLux <= 0.0) {

      lightCycleActive = true;

      setLight(true);

      Serial.println("LIGHT AUTO: ON");
    }

    return;
  }

  // Once the light reaches 16 lux, turn it OFF.
  if (lightCycleActive && lightLux >= 16.0) {

    setLight(false);

    lightCycleActive = false;

    lightCycleCompleted = true;

    Serial.println("LIGHT AUTO: OFF - CYCLE COMPLETE");

    return;
  }

  // Wait for lux to return to zero before another cycle.
  if (lightCycleCompleted && lightLux <= 0.0) {

    lightCycleCompleted = false;
  }
}

// ============================================================
// 22. PUMP AUTOMATIC CONTROL
// ============================================================

void automaticPumpControl() {

  if (!adsValid || !tankSafetyOK()) {

    setPump(false);

    return;
  }

  if (soilRaw <= 500) {

    setPump(true);

  } else {

    setPump(false);
  }
}

// ============================================================
// 23. MANUAL PUMP CONTROL
// ============================================================

void manualPumpControl() {

  if (!manualPumpRequest) {

    setPump(false);

    return;
  }

  // Safety interlock cannot be bypassed.
  if (!adsValid || !tankSafetyOK()) {

    setPump(false);

    Serial.println(
      "PUMP BLOCKED: INVALID SENSOR OR LOW TANK"
    );

    return;
  }

  if (soilRaw > 500) {

    setPump(false);

    Serial.println(
      "PUMP BLOCKED: SOIL IS NOT DRY"
    );

    return;
  }

  setPump(true);
}

// ============================================================
// 24. LIGHT MANUAL CONTROL
// ============================================================

void manualLightControl() {

  if (!lightSensorValid) {

    setLight(false);

    return;
  }

  setLight(manualLightRequest);
}

// ============================================================
// 25. CONTROL MANAGER
// ============================================================

void updateControls() {

  // PUMP
  if (pumpMode == AUTO_MODE) {

    automaticPumpControl();

  } else {

    manualPumpControl();
  }

  // LIGHT
  if (lightMode == AUTO_MODE) {

    automaticLightControl();

  } else {

    manualLightControl();
  }
}

// ============================================================
// 26. SERIAL COMMAND HANDLER
// ============================================================

void processSerialCommands() {

  if (!Serial.available()) {
    return;
  }

  String command = Serial.readStringUntil('\n');

  command.trim();
  command.toUpperCase();

  // PUMP MODE
  if (command == "PUMP AUTO") {

    pumpMode = AUTO_MODE;
    manualPumpRequest = false;

    Serial.println("PUMP MODE: AUTO");
  }

  else if (command == "PUMP MANUAL") {

    pumpMode = MANUAL_MODE;
    manualPumpRequest = false;

    setPump(false);

    Serial.println("PUMP MODE: MANUAL");
  }

  else if (command == "PUMP ON") {

    pumpMode = MANUAL_MODE;
    manualPumpRequest = true;

    Serial.println("MANUAL PUMP ON REQUEST");
  }

  else if (command == "PUMP OFF") {

    pumpMode = MANUAL_MODE;
    manualPumpRequest = false;

    setPump(false);

    Serial.println("MANUAL PUMP OFF");
  }

  // LIGHT MODE
  else if (command == "LIGHT AUTO") {

    lightMode = AUTO_MODE;

    lightCycleActive = false;
    lightCycleCompleted = false;

    Serial.println("LIGHT MODE: AUTO");
  }

  else if (command == "LIGHT MANUAL") {

    lightMode = MANUAL_MODE;
    manualLightRequest = false;

    setLight(false);

    Serial.println("LIGHT MODE: MANUAL");
  }

  else if (command == "LIGHT ON") {

    lightMode = MANUAL_MODE;
    manualLightRequest = true;

    Serial.println("MANUAL LIGHT ON REQUEST");
  }

  else if (command == "LIGHT OFF") {

    lightMode = MANUAL_MODE;
    manualLightRequest = false;

    setLight(false);

    Serial.println("MANUAL LIGHT OFF");
  }

  else if (command == "STATUS") {

    printSensorStatus();
  }

  else {

    Serial.println("UNKNOWN COMMAND");
  }
}

// ============================================================
// 27. SERIAL SENSOR MONITOR
// ============================================================

void printSensorStatus() {

  Serial.println();
  Serial.println("==================================");
  Serial.println("     SMART FARMING ASSISTANT");
  Serial.println("==================================");

  Serial.println("\n--- WATER QUALITY ---");

  Serial.print("pH: ");
  Serial.println(waterPH);

  Serial.print("TDS: ");
  Serial.print(tdsPPM);
  Serial.println(" ppm");

  Serial.print("Turbidity ADC: ");
  Serial.println(turbidityADC);

  Serial.print("Turbidity: ");
  Serial.println(turbidityStatus);

  Serial.println("\n--- SOIL ---");

  Serial.print("Soil ADC: ");
  Serial.println(soilRaw);

  Serial.print("Moisture: ");
  Serial.print(soilMoisture);
  Serial.println("%");

  Serial.print("Soil Status: ");
  Serial.println(soilStatus);

  Serial.println("\n--- TANK ---");

  Serial.print("Distance: ");
  Serial.print(tankDistance);
  Serial.println(" cm");

  Serial.print("Tank Level: ");
  Serial.print(tankLevel);
  Serial.println("%");

  Serial.println("\n--- ATMOSPHERE ---");

  Serial.print("Temperature: ");
  Serial.print(temperature);
  Serial.println(" C");

  Serial.print("Temperature Status: ");
  Serial.println(temperatureStatus);

  Serial.print("Humidity: ");
  Serial.print(humidity);
  Serial.println("%");

  Serial.print("MQ2 Raw: ");
  Serial.println(mq2Raw);

  Serial.print("Gas Status: ");
  Serial.println(mq2Status);

  Serial.print("Rain Raw: ");
  Serial.println(rainRaw);

  Serial.print("Rain Status: ");
  Serial.println(rainStatus);

  Serial.print("Light: ");
  Serial.print(lightLux);
  Serial.println(" lux");

  Serial.println("\n--- OUTPUTS ---");

  Serial.print("Pump Mode: ");
  Serial.println(pumpMode == AUTO_MODE ? "AUTO" : "MANUAL");

  Serial.print("Pump: ");
  Serial.println(pumpState ? "ON" : "OFF");

  Serial.print("Light Mode: ");
  Serial.println(lightMode == AUTO_MODE ? "AUTO" : "MANUAL");

  Serial.print("Light: ");
  Serial.println(lightState ? "ON" : "OFF");

  Serial.println("==================================");
}

// ============================================================
// 28. SETUP
// ============================================================

void setup() {

  Serial.begin(115200);

  Serial.setTimeout(20);

  delay(500);

  Serial.println();
  Serial.println("SMART FARMING ASSISTANT STARTING");

  // Initialize relays safely.
  digitalWrite(PUMP_RELAY_PIN, RELAY_OFF);
  digitalWrite(LIGHT_RELAY_PIN, RELAY_OFF);

  pinMode(PUMP_RELAY_PIN, OUTPUT);
  pinMode(LIGHT_RELAY_PIN, OUTPUT);

  setPump(false);
  setLight(false);

  // Ultrasonic
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);

  digitalWrite(TRIG_PIN, LOW);

  // Analog inputs
  analogReadResolution(12);

  analogSetPinAttenuation(
    MQ2_PIN,
    ADC_11db
  );

  analogSetPinAttenuation(
    RAIN_PIN,
    ADC_11db
  );

  // I2C
  Wire.begin(I2C_SDA, I2C_SCL);

  // ADS1115
  if (ads.begin(0x48, &Wire)) {

    ads.setGain(GAIN_TWOTHIRDS);

    adsValid = true;

    Serial.println("ADS1115 INITIALIZED");

  } else {

    adsValid = false;

    Serial.println("ERROR: ADS1115 NOT FOUND");
  }

  // DHT22
  dht.begin();

  Serial.println("DHT22 INITIALIZED");

  // BH1750
  if (lightMeter.begin(
        BH1750::CONTINUOUS_HIGH_RES_MODE,
        0x23,
        &Wire
      )) {

    Serial.println("BH1750 INITIALIZED");

  } else {

    lightSensorValid = false;

    Serial.println("ERROR: BH1750 NOT FOUND");
  }

  Serial.println();
  Serial.println("SYSTEM INITIALIZATION COMPLETE");

  Serial.println("\nSERIAL COMMANDS:");

  Serial.println("PUMP AUTO");
  Serial.println("PUMP MANUAL");
  Serial.println("PUMP ON");
  Serial.println("PUMP OFF");

  Serial.println("LIGHT AUTO");
  Serial.println("LIGHT MANUAL");
  Serial.println("LIGHT ON");
  Serial.println("LIGHT OFF");

  Serial.println("STATUS");

  Serial.println("\nDEFAULT MODE: AUTO");

  lastDHTRead = millis() - DHT_INTERVAL;
  lastAnalogRead = millis() - ANALOG_INTERVAL;
  lastLightRead = millis() - LIGHT_INTERVAL;
  lastTankRead = millis() - TANK_INTERVAL;
}

// ============================================================
// 29. MAIN LOOP
// ============================================================

void loop() {

  unsigned long currentMillis = millis();

  // Serial commands
  processSerialCommands();

  // DHT22
  if (currentMillis - lastDHTRead >= DHT_INTERVAL) {

    lastDHTRead = currentMillis;

    readDHT();
  }

  // Analog sensors and ADS1115
  if (currentMillis - lastAnalogRead >= ANALOG_INTERVAL) {

    lastAnalogRead = currentMillis;

    if (adsValid) {

      readADCSensors();

    } else {

      soilStatus = "INVALID";
    }

    readMQ2();

    readRain();
  }

  // BH1750
  if (currentMillis - lastLightRead >= LIGHT_INTERVAL) {

    lastLightRead = currentMillis;

    readLightSensor();
  }

  // Ultrasonic tank
  if (currentMillis - lastTankRead >= TANK_INTERVAL) {

    lastTankRead = currentMillis;

    calculateTankLevel();
  }

  // Output control
  updateControls();

  // Serial monitoring
  if (currentMillis - lastSerialPrint >= SERIAL_INTERVAL) {

    lastSerialPrint = currentMillis;

    printSensorStatus();
  }
}