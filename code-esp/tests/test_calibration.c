#include <stdio.h>
#include <assert.h>
#include <math.h>
#include <string.h>
#include "../main/sensor_calibration.h"

static void test_ph_calibration(void) {
    printf("Testing pH Calibration...\n");
    // Baseline voltage 1.784V must equal pH 7.00
    float ph_neutral = calculate_ph_value(1.784f);
    assert(fabs(ph_neutral - 7.00f) < 0.01f);
    assert(strcmp(classify_ph(ph_neutral), "NEUTRAL") == 0);

    // Acidic test: Higher voltage (e.g. 1.90V) -> pH = 7 + (1.784 - 1.90)/0.05916 = 5.04
    float ph_acidic = calculate_ph_value(1.900f);
    assert(ph_acidic < 6.0f);
    assert(strcmp(classify_ph(ph_acidic), "ACIDIC") == 0);

    // Alkaline test: Lower voltage (e.g. 1.60V) -> pH = 7 + (1.784 - 1.60)/0.05916 = 10.11
    float ph_alkaline = calculate_ph_value(1.600f);
    assert(ph_alkaline > 8.0f);
    assert(strcmp(classify_ph(ph_alkaline), "ALKALINE") == 0);

    // Clamping test (0 to 14)
    assert(calculate_ph_value(3.0f) == 0.0f);
    assert(calculate_ph_value(0.5f) == 14.0f);
    printf("-> pH tests passed successfully!\n");
}

static void test_tds_calibration(void) {
    printf("Testing TDS Calibration...\n");
    // At Vtds = 0, TDS must be 0
    float tds_zero = calculate_tds_value(0.0f, 25.0f);
    assert(tds_zero == 0.0f);

    // At 25 C and V = 1.0V:
    // (133.42 - 255.86 + 857.39) * 0.5 = 734.95 * 0.5 = 367.475 ppm
    float tds_1v = calculate_tds_value(1.0f, 25.0f);
    assert(fabs(tds_1v - 367.475f) < 0.1f);
    printf("-> TDS tests passed successfully!\n");
}

static void test_soil_calibration(void) {
    printf("Testing Soil Moisture Calibration...\n");
    assert(calculate_soil_moisture_percent(-5) == 0.0f);
    assert(calculate_soil_moisture_percent(0) == 0.0f);
    assert(calculate_soil_moisture_percent(5) == 5.0f);
    assert(calculate_soil_moisture_percent(10) == 5.0f);
    assert(calculate_soil_moisture_percent(300) == 30.0f);
    assert(calculate_soil_moisture_percent(500) == 30.0f);
    assert(strcmp(classify_soil_moisture(500, 30.0f), "DRY") == 0);

    // Midpoint: 501 + 570 = 1071 -> 31 + (570 * 68)/1140 = 31 + 34 = 65%
    float soil_mid = calculate_soil_moisture_percent(1071);
    assert(fabs(soil_mid - 65.0f) < 0.1f);
    assert(strcmp(classify_soil_moisture(1071, soil_mid), "MOIST") == 0);

    // Max wet
    assert(calculate_soil_moisture_percent(1641) == 99.0f);
    assert(calculate_soil_moisture_percent(1642) == 100.0f);
    assert(calculate_soil_moisture_percent(3000) == 100.0f);
    assert(strcmp(classify_soil_moisture(2000, 100.0f), "WET") == 0);
    printf("-> Soil moisture tests passed successfully!\n");
}

static void test_tank_calibration(void) {
    printf("Testing Ultrasonic Tank Calibration...\n");
    bool valid = false;
    // Distance <= 2cm -> 100%
    float level = calculate_tank_level_percent(1.5f, &valid);
    assert(valid == true);
    assert(level == 100.0f);

    // Distance >= 30cm -> 0%
    level = calculate_tank_level_percent(30.0f, &valid);
    assert(valid == true);
    assert(level == 0.0f);

    // Midpoint: 16cm -> (30 - 16)*100 / 28 = 14*100/28 = 50%
    level = calculate_tank_level_percent(16.0f, &valid);
    assert(valid == true);
    assert(fabs(level - 50.0f) < 0.1f);

    // Invalid distances
    level = calculate_tank_level_percent(0.1f, &valid);
    assert(valid == false);
    level = calculate_tank_level_percent(450.0f, &valid);
    assert(valid == false);
    printf("-> Tank calibration tests passed successfully!\n");
}

static void test_classification_logic(void) {
    printf("Testing Gas, Rain & Turbidity Classifications...\n");
    // Turbidity
    assert(strcmp(classify_turbidity(400), "VERY TURBID") == 0);
    assert(strcmp(classify_turbidity(1200), "TURBID") == 0);
    assert(strcmp(classify_turbidity(2000), "SLIGHTLY TURBID") == 0);
    assert(strcmp(classify_turbidity(3000), "CLEAR") == 0);
    assert(strcmp(classify_turbidity(3500), "VERY CLEAR") == 0);

    // Gas
    assert(strcmp(classify_gas(2000), "NORMAL / OPTIMAL") == 0);
    assert(strcmp(classify_gas(2800), "WARNING") == 0);
    assert(strcmp(classify_gas(3600), "HIGH / DANGER") == 0);

    // Rain
    assert(strcmp(classify_rain(3000), "RAIN DETECTED") == 0);
    assert(strcmp(classify_rain(3800), "NO RAIN") == 0);

    // Temperature
    assert(strcmp(classify_temperature(20.0f, true), "COLD") == 0);
    assert(strcmp(classify_temperature(28.0f, true), "MODERATE") == 0);
    assert(strcmp(classify_temperature(35.0f, true), "VERY HOT") == 0);
    assert(strcmp(classify_temperature(28.0f, false), "INVALID") == 0);
    printf("-> Classification tests passed successfully!\n");
}

int main(void) {
    printf("\n=== RUNNING ESP-IDF SENSOR & CALIBRATION UNIT TESTS ===\n");
    test_ph_calibration();
    test_tds_calibration();
    test_soil_calibration();
    test_tank_calibration();
    test_classification_logic();
    printf("=== ALL UNIT TESTS PASSED SUCCESSFULLY! ===\n\n");
    return 0;
}
