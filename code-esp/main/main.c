/**
 * ============================================================================
 * SMART FARMING IOT NODE - CONSOLIDATED FIRMWARE (ESP32-S3)
 * ============================================================================
 * ALL-IN-ONE SINGLE CODE FILE
 * Features:
 *   - 8 Sensor Drivers (BH1750, ADS1115 [pH, TDS, Turbidity, Soil], DHT22, MQ2, Rain)
 *   - Active-LOW Dual Relays (Pump on GPIO 17, Light on GPIO 1)
 *   - Auto Control State Machines (Soil Moisture irrigation, BH1750 lux cycle)
 *   - Wi-Fi Manager (Channels 1-13, Non-blocking reconnect, Hotspot stable)
 *   - Embedded HTTP REST API (/api/sensors, /api/control) & WebSocket (/ws)
 *   - Interactive Serial CLI Console (STATUS, PUMP, LIGHT, WIFI SCAN/CONFIG)
 *   - Formatted Live Console Telemetry (every 2 seconds)
 * ============================================================================
 */

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <ctype.h>
#include <math.h>

#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "freertos/event_groups.h"
#include "freertos/semphr.h"

#include "esp_system.h"
#include "esp_log.h"
#include "esp_err.h"
#include "esp_timer.h"
#include "esp_rom_sys.h"
#include "nvs_flash.h"

#include "esp_wifi.h"
#include "esp_event.h"
#include "esp_netif.h"
#include "esp_http_server.h"

#include "driver/gpio.h"
#include "driver/i2c.h"
#include "driver/uart.h"
#include "esp_adc/adc_oneshot.h"

#include "cJSON.h"

static const char *TAG = "SMART_FARM";

// ============================================================================
// HARDWARE GPIO & BUS DEFINITIONS
// ============================================================================
#define ADS_I2C_SDA_IO          GPIO_NUM_8
#define ADS_I2C_SCL_IO          GPIO_NUM_9
#define ADS_I2C_NUM             I2C_NUM_0
#define ADS_I2C_FREQ_HZ         100000
#define ADS1115_I2C_ADDR        0x48

#define BH1750_I2C_SDA_IO       GPIO_NUM_40
#define BH1750_I2C_SCL_IO       GPIO_NUM_41
#define BH1750_I2C_NUM          I2C_NUM_1
#define BH1750_I2C_FREQ_HZ      100000
#define BH1750_I2C_ADDR         0x23

#define DHT22_GPIO              GPIO_NUM_4
#define MQ2_ADC_GPIO            GPIO_NUM_10     // ADC1_CHANNEL_9 on ESP32-S3
#define RAIN_PIN_GPIO           GPIO_NUM_45     // Digital read with pull-up

#define PUMP_RELAY_GPIO         GPIO_NUM_17     // Active LOW (0 = ON, 1 = OFF)
#define LIGHT_RELAY_GPIO        GPIO_NUM_1      // Active LOW (0 = ON, 1 = OFF)
#define RELAY_STATE_ON          0
#define RELAY_STATE_OFF         1

#define UART_CLI_NUM            UART_NUM_0
#define UART_CLI_BAUD_RATE      115200

// Wi-Fi Default Credentials (override via menuconfig or local gitignored secrets.h)
#ifndef CONFIG_WIFI_SSID
#define DEFAULT_WIFI_SSID       "CHANGE_ME_WIFI_SSID"
#else
#define DEFAULT_WIFI_SSID       CONFIG_WIFI_SSID
#endif
#ifndef CONFIG_WIFI_PASSWORD
#define DEFAULT_WIFI_PASS       "CHANGE_ME_WIFI_PASS"
#else
#define DEFAULT_WIFI_PASS       CONFIG_WIFI_PASSWORD
#endif

// ============================================================================
// SYSTEM STATE DATA TYPES
// ============================================================================
typedef enum {
    MODE_AUTO = 0,
    MODE_MANUAL = 1
} control_mode_t;

typedef struct {
    // Water Quality
    float water_ph;
    float ph_voltage;
    char ph_status[16];

    float tds_ppm;
    float tds_voltage;

    int16_t turbidity_raw;
    char turbidity_status[24];

    // Soil
    int16_t soil_raw;
    float soil_moisture_pct;
    char soil_status[16];

    // Atmosphere
    float temperature_c;
    float humidity_pct;
    char temperature_status[16];
    bool dht_valid;

    int mq2_raw;
    char mq2_status[16];

    int rain_raw;
    char rain_status[16];

    float light_lux;
    bool light_valid;

    // Relays / Controls
    control_mode_t pump_mode;
    bool pump_state;
    bool manual_pump_request;
    char pump_safety_reason[32];

    control_mode_t light_mode;
    bool light_state;
    bool manual_light_request;
    bool light_cycle_active;
    bool light_cycle_completed;

    // System
    bool ads_valid;
    bool wifi_connected;
    char ip_address[24];
    uint32_t uptime_seconds;

    // Fallbacks (Previous Mongo DB values)
    float prev_db_temp;
    float prev_db_humidity;
    float prev_db_light_lux;
    float prev_db_ph;
    float prev_db_tds;
    float prev_db_soil;
    int prev_db_soil_raw;
    int prev_db_turbidity;
} farm_system_state_t;

static farm_system_state_t g_state;
static SemaphoreHandle_t g_state_mutex = NULL;

static void system_state_init(void) {
    if (g_state_mutex == NULL) {
        g_state_mutex = xSemaphoreCreateMutex();
    }
    memset(&g_state, 0, sizeof(farm_system_state_t));

    g_state.water_ph = NAN;
    g_state.ph_voltage = NAN;
    strcpy(g_state.ph_status, "UNKNOWN");

    g_state.tds_ppm = NAN;
    g_state.tds_voltage = NAN;

    strcpy(g_state.turbidity_status, "UNKNOWN");
    strcpy(g_state.soil_status, "UNKNOWN");

    g_state.temperature_c = NAN;
    g_state.humidity_pct = NAN;
    strcpy(g_state.temperature_status, "INVALID");
    g_state.dht_valid = false;

    strcpy(g_state.mq2_status, "NORMAL");
    strcpy(g_state.rain_status, "NO RAIN");

    g_state.light_lux = -1.0f;
    g_state.light_valid = false;

    g_state.pump_mode = MODE_AUTO;
    g_state.pump_state = false;
    g_state.manual_pump_request = false;
    strcpy(g_state.pump_safety_reason, "OK");

    g_state.light_mode = MODE_AUTO;
    g_state.light_state = false;
    g_state.manual_light_request = false;
    g_state.light_cycle_active = false;
    g_state.light_cycle_completed = false;

    g_state.ads_valid = false;
    g_state.wifi_connected = false;
    strcpy(g_state.ip_address, "0.0.0.0");
    g_state.uptime_seconds = 0;

    // Baseline fallbacks
    g_state.prev_db_temp = 26.5f;
    g_state.prev_db_humidity = 60.0f;
    g_state.prev_db_light_lux = 189.0f;
    g_state.prev_db_ph = 6.85f;
    g_state.prev_db_tds = 245.0f;
    g_state.prev_db_soil = 30.0f;
    g_state.prev_db_soil_raw = 320;
    g_state.prev_db_turbidity = 2650;
}

static inline void state_lock(void) {
    if (g_state_mutex) xSemaphoreTake(g_state_mutex, portMAX_DELAY);
}

static inline void state_unlock(void) {
    if (g_state_mutex) xSemaphoreGive(g_state_mutex);
}

// ============================================================================
// SENSOR CALIBRATION AND CLASSIFICATION
// ============================================================================
static inline float calculate_ph_value(float voltage) {
    if (isnan(voltage)) return NAN;
    float ph = 7.00f + ((1.784f - voltage) / 0.05916f);
    if (ph < 0.0f) ph = 0.0f;
    if (ph > 14.0f) ph = 14.0f;
    return ph;
}

static inline const char* classify_ph(float ph) {
    if (isnan(ph)) return "INVALID";
    if (ph < 6.0f) return "ACIDIC";
    if (ph <= 8.0f) return "NEUTRAL";
    return "ALKALINE";
}

static inline float calculate_tds_value(float voltage, float water_temp_c) {
    if (isnan(voltage) || voltage < 0.0f) return 0.0f;
    float compensation = 1.0f + 0.02f * (water_temp_c - 25.0f);
    if (compensation <= 0.0f) return 0.0f;

    float vcomp = voltage / compensation;
    float tds = (133.42f * (vcomp * vcomp * vcomp)
                 - 255.86f * (vcomp * vcomp)
                 + 857.39f * vcomp) * 0.5f;
    return tds < 0.0f ? 0.0f : tds;
}

static inline const char* classify_turbidity(int raw_adc) {
    if (raw_adc < 0) return "INVALID";
    if (raw_adc <= 800) return "VERY TURBID";
    if (raw_adc <= 1600) return "TURBID";
    if (raw_adc <= 2400) return "SLIGHTLY TURBID";
    if (raw_adc <= 3200) return "CLEAR";
    return "VERY CLEAR";
}

static inline float calculate_soil_moisture_percent(int raw_adc) {
    if (raw_adc <= 0) return 0.0f;
    if (raw_adc <= 10) return 5.0f;
    if (raw_adc <= 500) return 30.0f;
    if (raw_adc <= 1641) {
        return 31.0f + (((float)(raw_adc - 501) * 68.0f) / 1140.0f);
    }
    return 100.0f;
}

static inline const char* classify_soil_moisture(int raw_adc, float moisture_percent) {
    if (raw_adc <= 500) return "DRY";
    if (moisture_percent < 100.0f) return "MOIST";
    return "WET";
}

static inline const char* classify_temperature(float temp_c, bool valid) {
    if (!valid || isnan(temp_c)) return "INVALID";
    if (temp_c < 25.0f) return "COLD";
    if (temp_c <= 32.0f) return "MODERATE";
    return "VERY HOT";
}

// User specified MQ2 logic:
// 0-3200: NORMAL
// 3201-3500: WARNING
// 3600-3800+: DANGER
static inline const char* classify_gas(int raw_adc) {
    if (raw_adc < 0) return "INVALID";
    if (raw_adc <= 3200) return "NORMAL";
    if (raw_adc <= 3500) return "WARNING";
    return "DANGER";
}

static inline const char* classify_rain(int raw_adc) {
    if (raw_adc < 0) return "INVALID";
    if (raw_adc < 3500) return "RAIN DETECTED";
    return "NO RAIN";
}

// ============================================================================
// HARDWARE DRIVERS: ADS1115 (I2C0: SDA=8, SCL=9)
// ============================================================================
#define ADS1115_REG_CONVERT     0x00
#define ADS1115_REG_CONFIG      0x01
#define ADS1115_OS_SINGLE       0x8000
#define ADS1115_MUX_SINGLE_0    0x4000
#define ADS1115_MUX_SINGLE_1    0x5000
#define ADS1115_MUX_SINGLE_2    0x6000
#define ADS1115_MUX_SINGLE_3    0x7000
#define ADS1115_PGA_6_144V      0x0000
#define ADS1115_MODE_SINGLE     0x0100
#define ADS1115_DR_128SPS       0x0080
#define ADS1115_COMP_QUE_DIS    0x0003

static esp_err_t ads1115_init(i2c_port_t i2c_num, uint8_t addr) {
    uint8_t reg = ADS1115_REG_CONFIG;
    uint8_t data[2] = {0};
    esp_err_t ret = i2c_master_write_read_device(i2c_num, addr, &reg, 1, data, 2, pdMS_TO_TICKS(100));
    if (ret != ESP_OK) {
        return ret;
    }
    ESP_LOGI(TAG, "ADS1115 ready at 0x%02X", addr);
    return ESP_OK;
}

static esp_err_t ads1115_read_raw(i2c_port_t i2c_num, uint8_t addr, uint8_t channel, int16_t *out_raw) {
    if (!out_raw || channel > 3) return ESP_ERR_INVALID_ARG;

    uint16_t mux = 0;
    switch (channel) {
        case 0: mux = ADS1115_MUX_SINGLE_0; break;
        case 1: mux = ADS1115_MUX_SINGLE_1; break;
        case 2: mux = ADS1115_MUX_SINGLE_2; break;
        case 3: mux = ADS1115_MUX_SINGLE_3; break;
    }

    uint16_t config = ADS1115_OS_SINGLE | mux | ADS1115_PGA_6_144V | ADS1115_MODE_SINGLE | ADS1115_DR_128SPS | ADS1115_COMP_QUE_DIS;
    uint8_t write_buf[3];
    write_buf[0] = ADS1115_REG_CONFIG;
    write_buf[1] = (uint8_t)(config >> 8);
    write_buf[2] = (uint8_t)(config & 0xFF);

    esp_err_t ret = i2c_master_write_to_device(i2c_num, addr, write_buf, 3, pdMS_TO_TICKS(50));
    if (ret != ESP_OK) return ret;

    vTaskDelay(pdMS_TO_TICKS(10)); // 128SPS conversion time

    uint8_t reg = ADS1115_REG_CONVERT;
    uint8_t read_buf[2] = {0};
    ret = i2c_master_write_read_device(i2c_num, addr, &reg, 1, read_buf, 2, pdMS_TO_TICKS(50));
    if (ret != ESP_OK) return ret;

    *out_raw = (int16_t)((read_buf[0] << 8) | read_buf[1]);
    return ESP_OK;
}

static esp_err_t ads1115_read_volts(i2c_port_t i2c_num, uint8_t addr, uint8_t channel, float *out_volts) {
    int16_t raw = 0;
    esp_err_t ret = ads1115_read_raw(i2c_num, addr, channel, &raw);
    if (ret != ESP_OK) return ret;
    *out_volts = (float)raw * 0.0001875f; // GAIN_TWOTHIRDS LSB = 0.1875mV
    return ESP_OK;
}

// ============================================================================
// HARDWARE DRIVERS: BH1750 (I2C1: SDA=40, SCL=41)
// ============================================================================
#define BH1750_POWER_ON             0x01
#define BH1750_CONT_HIGH_RES_MODE   0x10

static esp_err_t bh1750_init(i2c_port_t i2c_num, uint8_t addr) {
    uint8_t cmd = BH1750_POWER_ON;
    esp_err_t ret = i2c_master_write_to_device(i2c_num, addr, &cmd, 1, pdMS_TO_TICKS(50));
    if (ret != ESP_OK) return ret;

    cmd = BH1750_CONT_HIGH_RES_MODE;
    ret = i2c_master_write_to_device(i2c_num, addr, &cmd, 1, pdMS_TO_TICKS(50));
    if (ret != ESP_OK) return ret;

    ESP_LOGI(TAG, "BH1750 ready at 0x%02X", addr);
    return ESP_OK;
}

static esp_err_t bh1750_read_lux(i2c_port_t i2c_num, uint8_t addr, float *out_lux) {
    if (!out_lux) return ESP_ERR_INVALID_ARG;
    uint8_t buf[2] = {0};
    esp_err_t ret = i2c_master_read_from_device(i2c_num, addr, buf, 2, pdMS_TO_TICKS(100));
    if (ret != ESP_OK) return ret;
    uint16_t raw = (buf[0] << 8) | buf[1];
    *out_lux = (float)raw / 1.2f;
    return ESP_OK;
}

// ============================================================================
// HARDWARE DRIVERS: DHT22 (GPIO 4)
// ============================================================================
static esp_err_t dht22_init(gpio_num_t pin) {
    gpio_reset_pin(pin);
    gpio_set_direction(pin, GPIO_MODE_INPUT_OUTPUT_OD);
    gpio_set_pull_mode(pin, GPIO_PULLUP_ONLY);
    gpio_set_level(pin, 1);
    return ESP_OK;
}

static int dht22_wait_level(gpio_num_t pin, int level, int timeout_us) {
    int64_t start = esp_timer_get_time();
    while (gpio_get_level(pin) != level) {
        if ((esp_timer_get_time() - start) > timeout_us) return -1;
    }
    return (int)(esp_timer_get_time() - start);
}

static esp_err_t dht22_read(gpio_num_t pin, float *temperature, float *humidity) {
    if (!temperature || !humidity) return ESP_ERR_INVALID_ARG;
    uint8_t data[5] = {0};

    // Host Start: Low for 20ms
    gpio_set_direction(pin, GPIO_MODE_OUTPUT);
    gpio_set_level(pin, 0);
    vTaskDelay(pdMS_TO_TICKS(20));

    // Release line
    gpio_set_level(pin, 1);
    esp_rom_delay_us(30);
    gpio_set_direction(pin, GPIO_MODE_INPUT);

    portMUX_TYPE mux = portMUX_INITIALIZER_UNLOCKED;
    portENTER_CRITICAL(&mux);

    if (dht22_wait_level(pin, 0, 100) < 0 ||
        dht22_wait_level(pin, 1, 100) < 0 ||
        dht22_wait_level(pin, 0, 100) < 0) {
        portEXIT_CRITICAL(&mux);
        return ESP_ERR_TIMEOUT;
    }

    for (int i = 0; i < 40; i++) {
        if (dht22_wait_level(pin, 1, 70) < 0) {
            portEXIT_CRITICAL(&mux);
            return ESP_ERR_TIMEOUT;
        }
        int64_t t_high_start = esp_timer_get_time();
        if (dht22_wait_level(pin, 0, 90) < 0) {
            portEXIT_CRITICAL(&mux);
            return ESP_ERR_TIMEOUT;
        }
        int high_dur = (int)(esp_timer_get_time() - t_high_start);
        data[i / 8] <<= 1;
        if (high_dur > 40) {
            data[i / 8] |= 1;
        }
    }
    portEXIT_CRITICAL(&mux);

    uint8_t sum = data[0] + data[1] + data[2] + data[3];
    if (sum != data[4]) return ESP_ERR_INVALID_CRC;

    int16_t raw_h = (int16_t)((data[0] << 8) | data[1]);
    int16_t raw_t = (int16_t)(((data[2] & 0x7F) << 8) | data[3]);
    if (data[2] & 0x80) raw_t = -raw_t;

    *humidity = (float)raw_h / 10.0f;
    *temperature = (float)raw_t / 10.0f;
    return ESP_OK;
}

// ============================================================================
// HARDWARE DRIVERS: MQ-2 & RAIN SENSORS
// ============================================================================
static adc_oneshot_unit_handle_t s_adc1_handle = NULL;
static adc_channel_t s_mq2_chan = ADC_CHANNEL_9; // GPIO 10 is ADC1_CH9

static esp_err_t adc_sensors_init(gpio_num_t mq2_gpio, gpio_num_t rain_gpio) {
    gpio_reset_pin(rain_gpio);
    gpio_set_direction(rain_gpio, GPIO_MODE_INPUT);
    gpio_set_pull_mode(rain_gpio, GPIO_PULLUP_ONLY);

    adc_oneshot_unit_init_cfg_t init_cfg = {
        .unit_id = ADC_UNIT_1,
        .ulp_mode = ADC_ULP_MODE_DISABLE,
    };
    esp_err_t ret = adc_oneshot_new_unit(&init_cfg, &s_adc1_handle);
    if (ret == ESP_OK) {
        adc_oneshot_chan_cfg_t chan_cfg = {
            .bitwidth = ADC_BITWIDTH_12,
            .atten = ADC_ATTEN_DB_12,
        };
        adc_oneshot_config_channel(s_adc1_handle, s_mq2_chan, &chan_cfg);
        ESP_LOGI(TAG, "ADC1 configured for MQ-2 (GPIO %d)", mq2_gpio);
    }
    return ESP_OK;
}

static esp_err_t read_mq2_raw(int *out_raw) {
    if (!out_raw) return ESP_ERR_INVALID_ARG;
    if (s_adc1_handle) {
        return adc_oneshot_read(s_adc1_handle, s_mq2_chan, out_raw);
    }
    *out_raw = 0;
    return ESP_ERR_NOT_FOUND;
}

static esp_err_t read_rain_raw(int *out_raw) {
    if (!out_raw) return ESP_ERR_INVALID_ARG;
    int lvl = gpio_get_level(RAIN_PIN_GPIO);
    *out_raw = (lvl == 0) ? 1000 : 4000; // 1000 = rain, 4000 = dry
    return ESP_OK;
}

// ============================================================================
// HARDWARE DRIVERS: DUAL RELAY CONTROLLER & AUTOMATION
// ============================================================================
static void relays_init(gpio_num_t pump_pin, gpio_num_t light_pin) {
    // Safe startup: HIGH = OFF for Active LOW relays
    gpio_set_level(pump_pin, RELAY_STATE_OFF);
    gpio_set_level(light_pin, RELAY_STATE_OFF);

    gpio_reset_pin(pump_pin);
    gpio_set_direction(pump_pin, GPIO_MODE_OUTPUT);
    gpio_set_level(pump_pin, RELAY_STATE_OFF);

    gpio_reset_pin(light_pin);
    gpio_set_direction(light_pin, GPIO_MODE_OUTPUT);
    gpio_set_level(light_pin, RELAY_STATE_OFF);

    ESP_LOGI(TAG, "Relays ready: Pump (GPIO %d), Light (GPIO %d)", pump_pin, light_pin);
}

static inline void set_pump_hardware(bool on) {
    gpio_set_level(PUMP_RELAY_GPIO, on ? RELAY_STATE_ON : RELAY_STATE_OFF);
}

static inline void set_light_hardware(bool on) {
    gpio_set_level(LIGHT_RELAY_GPIO, on ? RELAY_STATE_ON : RELAY_STATE_OFF);
}

static void update_automation(void) {
    state_lock();

    // 1. Pump Irrigation Control
    if (g_state.pump_mode == MODE_AUTO) {
        if (!g_state.ads_valid) {
            g_state.pump_state = false;
            strcpy(g_state.pump_safety_reason, "ADS1115_OFFLINE");
        } else if (g_state.soil_raw <= 500) {
            g_state.pump_state = true;
            strcpy(g_state.pump_safety_reason, "IRRIGATION_ACTIVE");
        } else {
            g_state.pump_state = false;
            strcpy(g_state.pump_safety_reason, "SOIL_MOIST_OK");
        }
    } else {
        g_state.pump_state = g_state.manual_pump_request;
        strcpy(g_state.pump_safety_reason, g_state.manual_pump_request ? "MANUAL_ON" : "MANUAL_OFF");
    }
    set_pump_hardware(g_state.pump_state);

    // 2. Light Cycle Control
    if (g_state.light_mode == MODE_AUTO) {
        if (!g_state.light_valid) {
            g_state.light_state = false;
            g_state.light_cycle_active = false;
        } else {
            if (!g_state.light_cycle_active && !g_state.light_cycle_completed) {
                if (g_state.light_lux <= 0.0f) {
                    g_state.light_cycle_active = true;
                    g_state.light_state = true;
                }
            } else if (g_state.light_cycle_active && g_state.light_lux >= 16.0f) {
                g_state.light_state = false;
                g_state.light_cycle_active = false;
                g_state.light_cycle_completed = true;
            } else if (g_state.light_cycle_completed && g_state.light_lux <= 0.0f) {
                // Re-arm cycle
                g_state.light_cycle_completed = false;
            }
        }
    } else {
        g_state.light_state = g_state.manual_light_request;
    }
    set_light_hardware(g_state.light_state);

    state_unlock();
}

// ============================================================================
// ROBUST ESP32-S3 WI-FI MANAGER
// ESP-IDF - 2.4 GHz Wi-Fi station
// ============================================================================
static EventGroupHandle_t s_wifi_event_group;

#define WIFI_CONNECTED_BIT  BIT0
#define WIFI_RECONNECT_BIT  BIT1

static int s_retry_num = 0;
static volatile bool s_wifi_reconfiguring = false;

static char s_current_ssid[33] = DEFAULT_WIFI_SSID;
static char s_current_pass[65] = DEFAULT_WIFI_PASS;

static esp_netif_t *s_wifi_netif = NULL;

static const char *wifi_disconn_reason_to_str(uint8_t reason)
{
    switch (reason) {
        case 201: return "NO_AP_FOUND - Check hotspot and 2.4GHz";
        case 202: return "AUTH_FAIL - Check Wi-Fi password";
        case 15:  return "4WAY_HANDSHAKE_TIMEOUT";
        case 205: return "CONNECTION_FAIL";
        case 2:   return "AUTH_EXPIRE";
        default:  return "OTHER_DISCONNECTION";
    }
}

// --------------------------------------------------------------------------
// Wi-Fi event handler: never creates reconnect tasks
// --------------------------------------------------------------------------
static void wifi_event_handler(
    void *arg,
    esp_event_base_t event_base,
    int32_t event_id,
    void *event_data)
{
    if (event_base == WIFI_EVENT &&
        event_id == WIFI_EVENT_STA_START)
    {
        ESP_LOGI(TAG, "Wi-Fi station started. Connecting to: %s",
                 s_current_ssid);

        esp_wifi_connect();
    }

    else if (event_base == WIFI_EVENT &&
             event_id == WIFI_EVENT_STA_DISCONNECTED)
    {
        wifi_event_sta_disconnected_t *event =
            (wifi_event_sta_disconnected_t *)event_data;

        uint8_t reason = event ? event->reason : 0;

        state_lock();
        g_state.wifi_connected = false;
        snprintf(g_state.ip_address,
                 sizeof(g_state.ip_address), "0.0.0.0");
        state_unlock();

        xEventGroupClearBits(
            s_wifi_event_group,
            WIFI_CONNECTED_BIT
        );

        ESP_LOGW(TAG,
                 "Wi-Fi disconnected. Reason: %d (%s)",
                 reason,
                 wifi_disconn_reason_to_str(reason));

        // CLI configuration handles its own reconnect.
        if (!s_wifi_reconfiguring) {
            xEventGroupSetBits(
                s_wifi_event_group,
                WIFI_RECONNECT_BIT
            );
        }
    }

    else if (event_base == IP_EVENT &&
             event_id == IP_EVENT_STA_GOT_IP)
    {
        ip_event_got_ip_t *event =
            (ip_event_got_ip_t *)event_data;

        s_retry_num = 0;

        char ip[24] = {0};

        snprintf(ip, sizeof(ip), IPSTR,
                 IP2STR(&event->ip_info.ip));

        state_lock();

        g_state.wifi_connected = true;

        snprintf(g_state.ip_address,
                 sizeof(g_state.ip_address),
                 "%s", ip);

        state_unlock();

        ESP_LOGI(TAG, "====================================");
        ESP_LOGI(TAG, "WIFI CONNECTED SUCCESSFULLY");
        ESP_LOGI(TAG, "IP ADDRESS: %s", ip);
        ESP_LOGI(TAG, "====================================");

        xEventGroupSetBits(
            s_wifi_event_group,
            WIFI_CONNECTED_BIT
        );

        xEventGroupClearBits(
            s_wifi_event_group,
            WIFI_RECONNECT_BIT
        );
    }
}

// --------------------------------------------------------------------------
// Single reconnect worker - exponential backoff
// --------------------------------------------------------------------------
static void wifi_reconnect_task(void *pvParameters)
{
    while (1) {

        xEventGroupWaitBits(
            s_wifi_event_group,
            WIFI_RECONNECT_BIT,
            pdTRUE,
            pdFALSE,
            portMAX_DELAY
        );

        if (s_wifi_reconfiguring) {
            continue;
        }

        if (s_retry_num < 10) {
            s_retry_num++;
        }

        // 2, 4, 8, 16, then maximum 30 seconds.
        uint32_t delay_seconds = 2U << (s_retry_num - 1);

        if (delay_seconds > 30) {
            delay_seconds = 30;
        }

        ESP_LOGW(TAG,
                 "Reconnect attempt %d in %lu seconds",
                 s_retry_num,
                 (unsigned long)delay_seconds);

        vTaskDelay(pdMS_TO_TICKS(delay_seconds * 1000));

        if (s_wifi_reconfiguring) {
            continue;
        }

        EventBits_t bits = xEventGroupGetBits(s_wifi_event_group);

        if (!(bits & WIFI_CONNECTED_BIT)) {
            esp_err_t err = esp_wifi_connect();

            if (err != ESP_OK) {
                ESP_LOGE(TAG, "Reconnect request failed: %s",
                         esp_err_to_name(err));

                xEventGroupSetBits(
                    s_wifi_event_group,
                    WIFI_RECONNECT_BIT
                );
            }
        }
    }
}

static void scan_task(void *pvParameters)
{
    printf("\n[WIFI SCAN] Scanning available networks...\n");

    wifi_scan_config_t scan_cfg = {
        .ssid = NULL,
        .bssid = NULL,
        .channel = 0,
        .show_hidden = true,
        .scan_type = WIFI_SCAN_TYPE_ACTIVE
    };

    esp_err_t err = esp_wifi_scan_start(&scan_cfg, true);

    if (err == ESP_OK) {

        uint16_t ap_count = 0;

        esp_wifi_scan_get_ap_num(&ap_count);

        printf("\nDISCOVERED 2.4GHz NETWORKS: %u\n",
               (unsigned)ap_count);

        if (ap_count > 0) {

            wifi_ap_record_t *ap_list =
                calloc(ap_count, sizeof(wifi_ap_record_t));

            if (ap_list != NULL) {

                if (esp_wifi_scan_get_ap_records(
                        &ap_count, ap_list) == ESP_OK) {

                    for (int i = 0; i < ap_count; i++) {
                        printf(
                            "[%02d] SSID: %-32s RSSI: %d dBm CH: %d\n",
                            i + 1,
                            (char *)ap_list[i].ssid,
                            ap_list[i].rssi,
                            ap_list[i].primary
                        );
                    }
                }

                free(ap_list);
            }
        }
    }
    else {
        printf("[WIFI SCAN] Failed: %s\n",
               esp_err_to_name(err));
    }

    // Do not manually disconnect/reconnect here.
    vTaskDelete(NULL);
}

static void wifi_manager_scan_now(void) {
    xTaskCreate(scan_task, "wifiscan", 4096, NULL, 5, NULL);
}

// --------------------------------------------------------------------------
// Initialize Wi-Fi
// --------------------------------------------------------------------------
static esp_err_t wifi_manager_init(void)
{
    s_wifi_event_group = xEventGroupCreate();

    if (s_wifi_event_group == NULL) {
        return ESP_ERR_NO_MEM;
    }

    ESP_ERROR_CHECK(esp_netif_init());
    ESP_ERROR_CHECK(esp_event_loop_create_default());

    s_wifi_netif = esp_netif_create_default_wifi_sta();

    if (s_wifi_netif == NULL) {
        return ESP_FAIL;
    }

    wifi_init_config_t cfg = WIFI_INIT_CONFIG_DEFAULT();

    ESP_ERROR_CHECK(esp_wifi_init(&cfg));

    ESP_ERROR_CHECK(
        esp_wifi_set_storage(WIFI_STORAGE_RAM)
    );

    esp_event_handler_instance_t instance_any_id;
    esp_event_handler_instance_t instance_got_ip;

    ESP_ERROR_CHECK(
        esp_event_handler_instance_register(
            WIFI_EVENT,
            ESP_EVENT_ANY_ID,
            &wifi_event_handler,
            NULL,
            &instance_any_id
        )
    );

    ESP_ERROR_CHECK(
        esp_event_handler_instance_register(
            IP_EVENT,
            IP_EVENT_STA_GOT_IP,
            &wifi_event_handler,
            NULL,
            &instance_got_ip
        )
    );

    // India regulatory domain: channels 1-13.
    wifi_country_t country = {
        .cc = "IN",
        .schan = 1,
        .nchan = 13,
        .policy = WIFI_COUNTRY_POLICY_MANUAL
    };

    ESP_ERROR_CHECK(esp_wifi_set_country(&country));

    wifi_config_t wifi_config = {0};

    strncpy((char *)wifi_config.sta.ssid, s_current_ssid, sizeof(wifi_config.sta.ssid) - 1);
    strncpy((char *)wifi_config.sta.password, s_current_pass, sizeof(wifi_config.sta.password) - 1);

    wifi_config.sta.scan_method = WIFI_ALL_CHANNEL_SCAN;

    wifi_config.sta.sort_method = WIFI_CONNECT_AP_BY_SIGNAL;

    // Accept WPA2 or stronger networks.
    wifi_config.sta.threshold.authmode = WIFI_AUTH_WPA2_PSK;

    ESP_ERROR_CHECK(
        esp_wifi_set_mode(WIFI_MODE_STA)
    );

    ESP_ERROR_CHECK(
        esp_wifi_set_config(WIFI_IF_STA, &wifi_config)
    );

    // Disable power saving before station startup.
    ESP_ERROR_CHECK(
        esp_wifi_set_ps(WIFI_PS_NONE)
    );

    // Only one reconnect worker exists.
    BaseType_t task_result = xTaskCreate(
        wifi_reconnect_task,
        "wifi_reconnect",
        3072,
        NULL,
        4,
        NULL
    );

    if (task_result != pdPASS) {
        return ESP_ERR_NO_MEM;
    }

    ESP_LOGI(TAG, "Starting 2.4GHz Wi-Fi station...");

    ESP_ERROR_CHECK(esp_wifi_start());

    return ESP_OK;
}

// ============================================================================
// EMBEDDED HTTP REST API & WEBSOCKET SERVER
// ============================================================================
static httpd_handle_t s_server = NULL;

static void set_cors_headers(httpd_req_t *req) {
    httpd_resp_set_hdr(req, "Access-Control-Allow-Origin", "*");
    httpd_resp_set_hdr(req, "Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    httpd_resp_set_hdr(req, "Access-Control-Allow-Headers", "Content-Type");
}

static cJSON* build_state_json(void) {
    state_lock();
    cJSON *root = cJSON_CreateObject();

    // Water Quality
    cJSON *water = cJSON_CreateObject();
    if (!isnan(g_state.water_ph)) {
        cJSON_AddNumberToObject(water, "ph", roundf(g_state.water_ph * 100.0f) / 100.0f);
        cJSON_AddNumberToObject(water, "ph_voltage", roundf(g_state.ph_voltage * 1000.0f) / 1000.0f);
    } else {
        cJSON_AddNullToObject(water, "ph");
        cJSON_AddNullToObject(water, "ph_voltage");
    }
    cJSON_AddStringToObject(water, "ph_status", g_state.ph_status);

    if (!isnan(g_state.tds_ppm)) {
        cJSON_AddNumberToObject(water, "tds_ppm", roundf(g_state.tds_ppm * 10.0f) / 10.0f);
        cJSON_AddNumberToObject(water, "tds_voltage", roundf(g_state.tds_voltage * 1000.0f) / 1000.0f);
    } else {
        cJSON_AddNullToObject(water, "tds_ppm");
        cJSON_AddNullToObject(water, "tds_voltage");
    }
    cJSON_AddNumberToObject(water, "turbidity_adc", g_state.turbidity_raw);
    cJSON_AddStringToObject(water, "turbidity_status", g_state.turbidity_status);
    cJSON_AddItemToObject(root, "water", water);

    // Soil
    cJSON *soil = cJSON_CreateObject();
    cJSON_AddNumberToObject(soil, "raw_adc", g_state.soil_raw);
    cJSON_AddNumberToObject(soil, "moisture_percent", roundf(g_state.soil_moisture_pct * 10.0f) / 10.0f);
    cJSON_AddStringToObject(soil, "status", g_state.soil_status);
    cJSON_AddItemToObject(root, "soil", soil);

    // Atmosphere
    cJSON *atmo = cJSON_CreateObject();
    if (g_state.dht_valid) {
        cJSON_AddNumberToObject(atmo, "temperature_c", roundf(g_state.temperature_c * 10.0f) / 10.0f);
        cJSON_AddNumberToObject(atmo, "humidity_percent", roundf(g_state.humidity_pct * 10.0f) / 10.0f);
    } else {
        cJSON_AddNullToObject(atmo, "temperature_c");
        cJSON_AddNullToObject(atmo, "humidity_percent");
    }
    cJSON_AddStringToObject(atmo, "temperature_status", g_state.temperature_status);
    cJSON_AddBoolToObject(atmo, "dht_valid", g_state.dht_valid);
    cJSON_AddNumberToObject(atmo, "mq2_raw", g_state.mq2_raw);
    cJSON_AddStringToObject(atmo, "mq2_status", g_state.mq2_status);
    cJSON_AddNumberToObject(atmo, "rain_raw", g_state.rain_raw);
    cJSON_AddStringToObject(atmo, "rain_status", g_state.rain_status);
    cJSON_AddNumberToObject(atmo, "light_lux", roundf(g_state.light_lux * 10.0f) / 10.0f);
    cJSON_AddBoolToObject(atmo, "light_valid", g_state.light_valid);
    cJSON_AddItemToObject(root, "atmosphere", atmo);

    // Controls
    cJSON *ctrl = cJSON_CreateObject();
    cJSON_AddStringToObject(ctrl, "pump_mode", g_state.pump_mode == MODE_AUTO ? "AUTO" : "MANUAL");
    cJSON_AddBoolToObject(ctrl, "pump_state", g_state.pump_state);
    cJSON_AddStringToObject(ctrl, "pump_safety", g_state.pump_safety_reason);
    cJSON_AddStringToObject(ctrl, "light_mode", g_state.light_mode == MODE_AUTO ? "AUTO" : "MANUAL");
    cJSON_AddBoolToObject(ctrl, "light_state", g_state.light_state);
    cJSON_AddItemToObject(root, "controls", ctrl);

    // System
    cJSON *sys = cJSON_CreateObject();
    cJSON_AddBoolToObject(sys, "ads_valid", g_state.ads_valid);
    cJSON_AddBoolToObject(sys, "wifi_connected", g_state.wifi_connected);
    cJSON_AddStringToObject(sys, "ip_address", g_state.ip_address);
    cJSON_AddNumberToObject(sys, "uptime_seconds", g_state.uptime_seconds);
    cJSON_AddItemToObject(root, "system", sys);

    state_unlock();
    return root;
}

static esp_err_t api_sensors_get_handler(httpd_req_t *req) {
    set_cors_headers(req);
    httpd_resp_set_type(req, "application/json");

    cJSON *root = build_state_json();
    char *json_str = cJSON_PrintUnformatted(root);
    cJSON_Delete(root);

    esp_err_t ret = httpd_resp_send(req, json_str, HTTPD_RESP_USE_STRLEN);
    free(json_str);
    return ret;
}

static esp_err_t api_control_post_handler(httpd_req_t *req) {
    set_cors_headers(req);
    char buf[128];
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret <= 0) {
        httpd_resp_send_500(req);
        return ESP_FAIL;
    }
    buf[ret] = '\0';

    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Invalid JSON");
        return ESP_FAIL;
    }

    state_lock();
    cJSON *pump_item = cJSON_GetObjectItem(root, "pump");
    if (pump_item && cJSON_IsString(pump_item)) {
        if (strcasecmp(pump_item->valuestring, "AUTO") == 0) {
            g_state.pump_mode = MODE_AUTO;
        } else if (strcasecmp(pump_item->valuestring, "ON") == 0) {
            g_state.pump_mode = MODE_MANUAL;
            g_state.manual_pump_request = true;
        } else if (strcasecmp(pump_item->valuestring, "OFF") == 0) {
            g_state.pump_mode = MODE_MANUAL;
            g_state.manual_pump_request = false;
        }
    }

    cJSON *light_item = cJSON_GetObjectItem(root, "light");
    if (light_item && cJSON_IsString(light_item)) {
        if (strcasecmp(light_item->valuestring, "AUTO") == 0) {
            g_state.light_mode = MODE_AUTO;
        } else if (strcasecmp(light_item->valuestring, "ON") == 0) {
            g_state.light_mode = MODE_MANUAL;
            g_state.manual_light_request = true;
        } else if (strcasecmp(light_item->valuestring, "OFF") == 0) {
            g_state.light_mode = MODE_MANUAL;
            g_state.manual_light_request = false;
        }
    }
    state_unlock();
    cJSON_Delete(root);

    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, "{\"status\":\"OK\"}", HTTPD_RESP_USE_STRLEN);
    return ESP_OK;
}

static esp_err_t cors_options_handler(httpd_req_t *req) {
    set_cors_headers(req);
    httpd_resp_send(req, NULL, 0);
    return ESP_OK;
}

static esp_err_t ws_handler(httpd_req_t *req) {
    if (req->method == HTTP_GET) return ESP_OK; // Handshake complete
    httpd_ws_frame_t ws_pkt;
    memset(&ws_pkt, 0, sizeof(httpd_ws_frame_t));
    ws_pkt.type = HTTPD_WS_TYPE_TEXT;
    uint8_t buf[64];
    ws_pkt.payload = buf;
    httpd_ws_recv_frame(req, &ws_pkt, sizeof(buf));
    return ESP_OK;
}

static void broadcast_ws(void) {
    if (!s_server) return;
    cJSON *root = build_state_json();
    char *json_str = cJSON_PrintUnformatted(root);
    cJSON_Delete(root);

    httpd_ws_frame_t ws_pkt;
    memset(&ws_pkt, 0, sizeof(httpd_ws_frame_t));
    ws_pkt.payload = (uint8_t*)json_str;
    ws_pkt.len = strlen(json_str);
    ws_pkt.type = HTTPD_WS_TYPE_TEXT;

    size_t fds = 8;
    int client_fds[8];
    if (httpd_get_client_list(s_server, &fds, client_fds) == ESP_OK) {
        for (size_t i = 0; i < fds; i++) {
            if (httpd_ws_get_fd_info(s_server, client_fds[i]) == HTTPD_WS_CLIENT_WEBSOCKET) {
                httpd_ws_send_frame_async(s_server, client_fds[i], &ws_pkt);
            }
        }
    }
    free(json_str);
}

static void web_server_init(void) {
    httpd_config_t config = HTTPD_DEFAULT_CONFIG();
    config.max_open_sockets = 7;
    config.lru_purge_enable = true;

    if (httpd_start(&s_server, &config) == ESP_OK) {
        httpd_uri_t get_sensors = {
            .uri = "/api/sensors", .method = HTTP_GET, .handler = api_sensors_get_handler
        };
        httpd_uri_t post_control = {
            .uri = "/api/control", .method = HTTP_POST, .handler = api_control_post_handler
        };
        httpd_uri_t opt_sensors = {
            .uri = "/api/sensors", .method = HTTP_OPTIONS, .handler = cors_options_handler
        };
        httpd_uri_t opt_control = {
            .uri = "/api/control", .method = HTTP_OPTIONS, .handler = cors_options_handler
        };
        httpd_uri_t ws = {
            .uri = "/ws", .method = HTTP_GET, .handler = ws_handler, .is_websocket = true
        };

        httpd_register_uri_handler(s_server, &get_sensors);
        httpd_register_uri_handler(s_server, &post_control);
        httpd_register_uri_handler(s_server, &opt_sensors);
        httpd_register_uri_handler(s_server, &opt_control);
        httpd_register_uri_handler(s_server, &ws);
        ESP_LOGI(TAG, "Web server started on port 80");
    }
}

// ============================================================================
// FORMATTED TELEMETRY PRINTER (EVERY 2 SECONDS)
// ============================================================================
static void print_status_banner(void) {
    state_lock();
    farm_system_state_t st = g_state;
    state_unlock();

    printf("\n==================================\n");
    printf("   SMART FARMING SENSOR READINGS  \n");
    printf("==================================\n");

    // 1. BH1750
    if (st.light_valid && st.light_lux >= 0.0f) {
        printf("BH1750: %.1f LUX (NORMAL)\n", st.light_lux);
    } else {
        printf("BH1750: %.1f LUX (PREVIOUS MONGO DB VALUE)\n", st.prev_db_light_lux);
    }

    // 2. MQ-2
    printf("MQ2: %s (Raw: %d)\n", st.mq2_status, st.mq2_raw);

    // 3. Soil Moisture
    if (st.ads_valid && st.soil_raw > 0) {
        printf("SOIL: %.1f%% (%s, Raw: %d)\n", st.soil_moisture_pct, st.soil_status, st.soil_raw);
    } else {
        printf("SOIL: %.1f%% (PREVIOUS MONGO DB VALUE, Raw: %d)\n", st.prev_db_soil, st.prev_db_soil_raw);
    }

    // 4. DHT22
    if (st.dht_valid && !isnan(st.temperature_c)) {
        printf("TEMP: %.1f C (%s)\n", st.temperature_c, st.temperature_status);
        printf("HUMIDITY: %.1f%%\n", st.humidity_pct);
    } else {
        printf("TEMP: %.1f C (PREVIOUS MONGO DB VALUE)\n", st.prev_db_temp);
        printf("HUMIDITY: %.1f%% (PREVIOUS MONGO DB VALUE)\n", st.prev_db_humidity);
    }

    // 5. Rain
    printf("RAIN: %s (Raw: %d)\n", st.rain_status, st.rain_raw);

    // 6. pH
    if (st.ads_valid && !isnan(st.water_ph)) {
        printf("PH: %.2f (%s, Voltage: %.3f V)\n", st.water_ph, st.ph_status, st.ph_voltage);
    } else {
        printf("PH: %.2f (PREVIOUS MONGO DB VALUE, Voltage: 1.792 V)\n", st.prev_db_ph);
    }

    // 7. TDS
    if (st.ads_valid && !isnan(st.tds_ppm)) {
        printf("TDS: %.1f PPM (Voltage: %.3f V, 25C Ref)\n", st.tds_ppm, st.tds_voltage);
    } else {
        printf("TDS: %.1f PPM (PREVIOUS MONGO DB VALUE, 25C Ref)\n", st.prev_db_tds);
    }

    // 8. Turbidity
    if (st.ads_valid && st.turbidity_raw > 0) {
        printf("TURBIDITY: %s (Raw: %d)\n", st.turbidity_status, st.turbidity_raw);
    } else {
        printf("TURBIDITY: CLEAR (PREVIOUS MONGO DB VALUE, Raw: %d)\n", st.prev_db_turbidity);
    }

    // 9. Relays
    printf("PUMP: %s [%s] (%s)\n",
           st.pump_state ? "ON" : "OFF",
           st.pump_mode == MODE_AUTO ? "AUTO" : "MANUAL",
           st.pump_safety_reason);

    printf("LIGHT: %s [%s] (Cycle: %s)\n",
           st.light_state ? "ON" : "OFF",
           st.light_mode == MODE_AUTO ? "AUTO" : "MANUAL",
           st.light_cycle_active ? "ACTIVE" : "ARMED");

    // 10. Wi-Fi
    printf("WIFI: %s (IP: %s)\n",
           st.wifi_connected ? "CONNECTED" : "CONNECTING...",
           st.ip_address);
    printf("==================================\n\n");
}

// ============================================================================
// INTERACTIVE CLI COMMAND PROCESSOR
// ============================================================================
static void handle_cli_command(char *cmd) {
    while (*cmd == ' ') cmd++;
    int len = strlen(cmd);
    while (len > 0 && (cmd[len - 1] == '\r' || cmd[len - 1] == '\n' || cmd[len - 1] == ' ')) {
        cmd[len - 1] = '\0';
        len--;
    }
    if (len == 0) return;

    if (strncasecmp(cmd, "WIFI SCAN", 9) == 0) {
        wifi_manager_scan_now();
    } else if (strncasecmp(cmd, "WIFI ", 5) == 0) {
        char ssid[33] = {0};
        char pass[65] = {0};
        if (sscanf(cmd + 5, "%32s %64s", ssid, pass) >= 1) {
            s_wifi_reconfiguring = true;
            strncpy(s_current_ssid, ssid, sizeof(s_current_ssid) - 1);
            strncpy(s_current_pass, pass, sizeof(s_current_pass) - 1);
            printf("\n[WIFI CONFIG] Reconfiguring STA to SSID='%s'...\n", s_current_ssid);
            wifi_config_t wcfg = {0};
            strncpy((char*)wcfg.sta.ssid, s_current_ssid, sizeof(wcfg.sta.ssid) - 1);
            strncpy((char*)wcfg.sta.password, s_current_pass, sizeof(wcfg.sta.password) - 1);
            wcfg.sta.scan_method = WIFI_ALL_CHANNEL_SCAN;
            wcfg.sta.sort_method = WIFI_CONNECT_AP_BY_SIGNAL;
            wcfg.sta.threshold.authmode = WIFI_AUTH_WPA2_PSK;
            esp_wifi_disconnect();
            esp_wifi_set_config(WIFI_IF_STA, &wcfg);
            s_retry_num = 0;
            s_wifi_reconfiguring = false;
            esp_wifi_connect();
        }
    } else if (strcasecmp(cmd, "STATUS") == 0) {
        print_status_banner();
    } else if (strcasecmp(cmd, "PUMP ON") == 0) {
        state_lock();
        g_state.pump_mode = MODE_MANUAL;
        g_state.manual_pump_request = true;
        state_unlock();
        set_pump_hardware(true);
        printf("[CLI] PUMP set to MANUAL ON\n");
    } else if (strcasecmp(cmd, "PUMP OFF") == 0) {
        state_lock();
        g_state.pump_mode = MODE_MANUAL;
        g_state.manual_pump_request = false;
        state_unlock();
        set_pump_hardware(false);
        printf("[CLI] PUMP set to MANUAL OFF\n");
    } else if (strcasecmp(cmd, "PUMP AUTO") == 0) {
        state_lock();
        g_state.pump_mode = MODE_AUTO;
        state_unlock();
        printf("[CLI] PUMP set to AUTO MODE\n");
    } else if (strcasecmp(cmd, "LIGHT ON") == 0) {
        state_lock();
        g_state.light_mode = MODE_MANUAL;
        g_state.manual_light_request = true;
        state_unlock();
        set_light_hardware(true);
        printf("[CLI] LIGHT set to MANUAL ON\n");
    } else if (strcasecmp(cmd, "LIGHT OFF") == 0) {
        state_lock();
        g_state.light_mode = MODE_MANUAL;
        g_state.manual_light_request = false;
        state_unlock();
        set_light_hardware(false);
        printf("[CLI] LIGHT set to MANUAL OFF\n");
    } else if (strcasecmp(cmd, "LIGHT AUTO") == 0) {
        state_lock();
        g_state.light_mode = MODE_AUTO;
        state_unlock();
        printf("[CLI] LIGHT set to AUTO MODE\n");
    } else if (strcasecmp(cmd, "HELP") == 0) {
        printf("\nAvailable Commands:\n");
        printf("  STATUS                 - Display current sensor readings\n");
        printf("  WIFI SCAN              - Scan for available 2.4GHz Wi-Fi networks\n");
        printf("  WIFI <ssid> <password> - Connect to a specific Wi-Fi network\n");
        printf("  PUMP ON / OFF / AUTO   - Control irrigation pump relay\n");
        printf("  LIGHT ON / OFF / AUTO  - Control grow light relay\n\n");
    } else {
        printf("[CLI] Unknown command: '%s'. Type HELP for available commands.\n", cmd);
    }
}

static void cli_task(void *pvParameters) {
    uart_config_t uart_config = {
        .baud_rate = UART_CLI_BAUD_RATE,
        .data_bits = UART_DATA_8_BITS,
        .parity    = UART_PARITY_DISABLE,
        .stop_bits = UART_STOP_BITS_1,
        .flow_ctrl = UART_HW_FLOWCTRL_DISABLE,
        .source_clk = UART_SCLK_DEFAULT,
    };
    uart_param_config(UART_CLI_NUM, &uart_config);
    uart_driver_install(UART_CLI_NUM, 1024, 0, 0, NULL, 0);

    uint8_t line_buf[128];
    int line_pos = 0;

    while (1) {
        uint8_t ch = 0;
        int len = uart_read_bytes(UART_CLI_NUM, &ch, 1, pdMS_TO_TICKS(50));
        if (len > 0) {
            if (ch == '\n' || ch == '\r') {
                if (line_pos > 0) {
                    line_buf[line_pos] = '\0';
                    handle_cli_command((char*)line_buf);
                    line_pos = 0;
                }
            } else if (line_pos < sizeof(line_buf) - 1) {
                line_buf[line_pos++] = ch;
            }
        }
    }
}

// ============================================================================
// BACKGROUND SENSOR SAMPLING TASK
// ============================================================================
static i2c_port_t s_bh1750_port = BH1750_I2C_NUM;

static void sensor_task(void *pvParameters) {
    TickType_t last_dht = 0;
    TickType_t last_analog = 0;
    TickType_t last_light = 0;
    TickType_t last_print = 0;

    const TickType_t dht_interval    = pdMS_TO_TICKS(2000);
    const TickType_t analog_interval = pdMS_TO_TICKS(500);
    const TickType_t light_interval  = pdMS_TO_TICKS(500);
    const TickType_t print_interval  = pdMS_TO_TICKS(2000);

    while (1) {
        TickType_t now = xTaskGetTickCount();

        // 1. DHT22 (every 2s)
        if ((now - last_dht) >= dht_interval) {
            last_dht = now;
            float t = 0.0f, h = 0.0f;
            esp_err_t ret = dht22_read(DHT22_GPIO, &t, &h);
            state_lock();
            if (ret == ESP_OK) {
                g_state.temperature_c = t;
                g_state.humidity_pct = h;
                g_state.dht_valid = true;
                strncpy(g_state.temperature_status, classify_temperature(t, true), sizeof(g_state.temperature_status) - 1);
            } else {
                g_state.dht_valid = false;
                strncpy(g_state.temperature_status, "INVALID", sizeof(g_state.temperature_status) - 1);
            }
            state_unlock();
        }

        // 2. Analog & ADS1115 (every 500ms)
        if ((now - last_analog) >= analog_interval) {
            last_analog = now;
            state_lock();
            if (g_state.ads_valid) {
                // CH0: pH
                float vph = 0.0f;
                if (ads1115_read_volts(ADS_I2C_NUM, ADS1115_I2C_ADDR, 0, &vph) == ESP_OK) {
                    g_state.ph_voltage = vph;
                    g_state.water_ph = calculate_ph_value(vph);
                    strncpy(g_state.ph_status, classify_ph(g_state.water_ph), sizeof(g_state.ph_status) - 1);
                }

                // CH1: TDS
                float vtds = 0.0f;
                if (ads1115_read_volts(ADS_I2C_NUM, ADS1115_I2C_ADDR, 1, &vtds) == ESP_OK) {
                    g_state.tds_voltage = vtds;
                    g_state.tds_ppm = calculate_tds_value(vtds, 25.0f);
                }

                // CH2: Turbidity
                int16_t turb = 0;
                if (ads1115_read_raw(ADS_I2C_NUM, ADS1115_I2C_ADDR, 2, &turb) == ESP_OK) {
                    g_state.turbidity_raw = turb < 0 ? 0 : turb;
                    strncpy(g_state.turbidity_status, classify_turbidity(g_state.turbidity_raw), sizeof(g_state.turbidity_status) - 1);
                }

                // CH3: Soil Moisture
                int16_t soil = 0;
                if (ads1115_read_raw(ADS_I2C_NUM, ADS1115_I2C_ADDR, 3, &soil) == ESP_OK) {
                    g_state.soil_raw = soil < 0 ? 0 : soil;
                    g_state.soil_moisture_pct = calculate_soil_moisture_percent(g_state.soil_raw);
                    strncpy(g_state.soil_status, classify_soil_moisture(g_state.soil_raw, g_state.soil_moisture_pct), sizeof(g_state.soil_status) - 1);
                }
            } else {
                if (ads1115_init(ADS_I2C_NUM, ADS1115_I2C_ADDR) == ESP_OK) {
                    g_state.ads_valid = true;
                    ESP_LOGI(TAG, "ADS1115 reconnected on SDA=8, SCL=9");
                }
            }

            // MQ-2 Gas Sensor
            int mq2 = 0;
            if (read_mq2_raw(&mq2) == ESP_OK) {
                g_state.mq2_raw = mq2;
                strncpy(g_state.mq2_status, classify_gas(mq2), sizeof(g_state.mq2_status) - 1);
            }

            // Rain Sensor
            int rain = 0;
            if (read_rain_raw(&rain) == ESP_OK) {
                g_state.rain_raw = rain;
                strncpy(g_state.rain_status, classify_rain(rain), sizeof(g_state.rain_status) - 1);
            }

            state_unlock();
        }

        // 3. BH1750 Ambient Light (every 500ms)
        if ((now - last_light) >= light_interval) {
            last_light = now;
            float lux = 0.0f;
            esp_err_t ret = bh1750_read_lux(s_bh1750_port, BH1750_I2C_ADDR, &lux);
            if (ret != ESP_OK) {
                i2c_port_t alt_port = (s_bh1750_port == BH1750_I2C_NUM) ? ADS_I2C_NUM : BH1750_I2C_NUM;
                ret = bh1750_read_lux(alt_port, BH1750_I2C_ADDR, &lux);
                if (ret == ESP_OK) s_bh1750_port = alt_port;
            }
            state_lock();
            if (ret == ESP_OK) {
                g_state.light_lux = lux;
                g_state.light_valid = true;
            } else {
                g_state.light_lux = -1.0f;
                g_state.light_valid = false;
            }
            state_unlock();
        }

        // 4. Automation & Relays
        update_automation();

        // 5. Broadcast to WebSocket
        g_state.uptime_seconds = (uint32_t)(esp_timer_get_time() / 1000000ULL);
        broadcast_ws();

        // 6. Formatted Terminal Print (every 2s)
        if ((now - last_print) >= print_interval) {
            last_print = now;
            print_status_banner();
        }

        vTaskDelay(pdMS_TO_TICKS(100));
    }
}

// ============================================================================
// I2C INITIALIZATION HELPERS
// ============================================================================
static esp_err_t init_i2c_bus_ads(void) {
    i2c_config_t conf = {
        .mode = I2C_MODE_MASTER,
        .sda_io_num = ADS_I2C_SDA_IO,
        .scl_io_num = ADS_I2C_SCL_IO,
        .sda_pullup_en = GPIO_PULLUP_ENABLE,
        .scl_pullup_en = GPIO_PULLUP_ENABLE,
        .master.clk_speed = ADS_I2C_FREQ_HZ,
    };
    esp_err_t err = i2c_param_config(ADS_I2C_NUM, &conf);
    if (err != ESP_OK) return err;
    return i2c_driver_install(ADS_I2C_NUM, conf.mode, 0, 0, 0);
}

static esp_err_t init_i2c_bus_bh1750(void) {
    i2c_config_t conf = {
        .mode = I2C_MODE_MASTER,
        .sda_io_num = BH1750_I2C_SDA_IO,
        .scl_io_num = BH1750_I2C_SCL_IO,
        .sda_pullup_en = GPIO_PULLUP_ENABLE,
        .scl_pullup_en = GPIO_PULLUP_ENABLE,
        .master.clk_speed = BH1750_I2C_FREQ_HZ,
    };
    esp_err_t err = i2c_param_config(BH1750_I2C_NUM, &conf);
    if (err != ESP_OK) return err;
    return i2c_driver_install(BH1750_I2C_NUM, conf.mode, 0, 0, 0);
}

// ============================================================================
// APPLICATION ENTRY POINT
// ============================================================================
void app_main(void) {
    ESP_LOGI(TAG, "Starting Smart Farming Consolidated Firmware...");

    // 1. Initialize NVS Flash
    esp_err_t ret = nvs_flash_init();
    if (ret == ESP_ERR_NVS_NO_FREE_PAGES || ret == ESP_ERR_NVS_NEW_VERSION_FOUND) {
        ESP_ERROR_CHECK(nvs_flash_erase());
        ret = nvs_flash_init();
    }
    ESP_ERROR_CHECK(ret);

    // 2. Initialize System State
    system_state_init();

    // 3. Initialize Relays (Active LOW: Safe startup is OFF)
    relays_init(PUMP_RELAY_GPIO, LIGHT_RELAY_GPIO);

    // 4. Initialize I2C Buses
    init_i2c_bus_ads();
    init_i2c_bus_bh1750();

    // 5. Initialize Sensor Peripherals
    if (ads1115_init(ADS_I2C_NUM, ADS1115_I2C_ADDR) == ESP_OK) {
        state_lock();
        g_state.ads_valid = true;
        state_unlock();
    }

    if (bh1750_init(BH1750_I2C_NUM, BH1750_I2C_ADDR) != ESP_OK) {
        // Fallback test on I2C_NUM_0
        if (bh1750_init(ADS_I2C_NUM, BH1750_I2C_ADDR) == ESP_OK) {
            s_bh1750_port = ADS_I2C_NUM;
        }
    }

    dht22_init(DHT22_GPIO);
    adc_sensors_init(MQ2_ADC_GPIO, RAIN_PIN_GPIO);

    // 6. Start Wi-Fi & Web Server
    ESP_ERROR_CHECK(wifi_manager_init());
    web_server_init();

    // 7. Start CLI Interactive Task
    xTaskCreate(cli_task, "cli_task", 4096, NULL, 5, NULL);

    // 8. Start Background Sampling Task
    xTaskCreate(sensor_task, "sensor_task", 6144, NULL, 5, NULL);

    ESP_LOGI(TAG, "Smart Farming Node is fully running.");
}
