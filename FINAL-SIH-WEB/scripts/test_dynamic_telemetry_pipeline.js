import { getDynamicTelemetry, computeEnvironmentalScore } from '../server/telemetryPipeline.js';
import { ingestSensorData } from '../server/esp32SerialService.js';
import { getRedisClient } from '../server/redisClient.js';
import { getMongoClient, closeMongo } from '../server/mongoDb.js';

async function runTests() {
    console.log('====================================================');
    console.log('   DYNAMIC TELEMETRY PIPELINE & ENVIRONMENT SCORE   ');
    console.log('====================================================');

    await getMongoClient();
    const redis = getRedisClient();

    // TEST 1: Score function unit checks
    console.log('\n--- TEST 1: Environmental Score Calculation ---');
    const optimalConditions = {
        temperature: 25.0,
        humidity: 60.0,
        soil_moisture: 55.0,
        gasDetected: false,
        ph: 6.85
    };
    const scoreOptimal = computeEnvironmentalScore(optimalConditions);
    console.log('Optimal Conditions -> Score:', scoreOptimal.score, 'Rating:', scoreOptimal.rating);
    if (scoreOptimal.score < 85 || !scoreOptimal.rating.includes('OPTIMAL')) {
        throw new Error(`Score optimal test failed: expected >= 85, got ${scoreOptimal.score}`);
    }

    const stressConditions = {
        temperature: 42.0,
        humidity: 20.0,
        soil_moisture: 10.0,
        gasDetected: true,
        ph: 4.2
    };
    const scoreStress = computeEnvironmentalScore(stressConditions);
    console.log('Stress Conditions -> Score:', scoreStress.score, 'Rating:', scoreStress.rating);
    if (scoreStress.score > 50 || !scoreStress.rating.includes('CRITICAL')) {
        throw new Error(`Score stress test failed: expected <= 50, got ${scoreStress.score}`);
    }

    const nullConditions = {
        temperature: null,
        humidity: null,
        soil_moisture: null,
        gasDetected: null,
        ph: null
    };
    const scoreNull = computeEnvironmentalScore(nullConditions);
    console.log('Null Conditions -> Score:', scoreNull.score, 'Rating:', scoreNull.rating);
    if (scoreNull.score !== null) {
        throw new Error(`Score null test failed: expected null, got ${scoreNull.score}`);
    }

    // TEST 2: Scenario B - Network ONLINE & Sensors DISCONNECTED -> DB Last Known
    console.log('\n--- TEST 2: Network ONLINE & Sensors DISCONNECTED ---');
    const resScenarioB = await getDynamicTelemetry(true);
    console.log('Data Source:', resScenarioB.dataSource);
    console.log('Is Historical:', resScenarioB.telemetry?.isHistorical);
    console.log('Temperature:', resScenarioB.temperature);
    console.log('pH:', resScenarioB.ph);
    console.log('Score:', resScenarioB.environment?.score, 'Rating:', resScenarioB.environment?.rating);
    if (resScenarioB.dataSource !== 'DATABASE_LAST_CONNECTED') {
        throw new Error(`Expected DATABASE_LAST_CONNECTED, got ${resScenarioB.dataSource}`);
    }

    // TEST 3: Scenario C - Network OFFLINE & Sensors DISCONNECTED -> NULL
    console.log('\n--- TEST 3: Network OFFLINE & Sensors DISCONNECTED ---');
    const resScenarioC = await getDynamicTelemetry(false);
    console.log('Data Source:', resScenarioC.dataSource);
    console.log('Temperature:', resScenarioC.temperature);
    console.log('Humidity:', resScenarioC.humidity);
    console.log('pH:', resScenarioC.ph);
    console.log('Score:', resScenarioC.environment?.score, 'Rating:', resScenarioC.environment?.rating);
    if (resScenarioC.dataSource !== 'NULL_DISCONNECTED' || resScenarioC.temperature !== null || resScenarioC.ph !== null) {
        throw new Error(`Expected NULL_DISCONNECTED with null fields, got ${JSON.stringify(resScenarioC)}`);
    }

    // TEST 4: Scenario A - Network OFFLINE & Sensors CONNECTED -> REDIS Cache
    console.log('\n--- TEST 4: Network OFFLINE & Sensors CONNECTED ---');
    // Simulate incoming sensor packet to esp32SerialService
    ingestSensorData({
        node: 1,
        temperature: 27.2,
        humidity: 62.0,
        lux: 450.0,
        co2: 410,
        gasDetected: false,
        rainDetected: false
    });
    ingestSensorData({
        node: 2,
        ph: 6.9,
        tds_ppm: 210,
        turbidity_ntu: 2,
        soil_moisture: 48
    });

    const resScenarioA = await getDynamicTelemetry(false);
    console.log('Data Source:', resScenarioA.dataSource);
    console.log('Extracted from Redis Cache: Temperature:', resScenarioA.temperature, 'pH:', resScenarioA.ph);
    console.log('Score:', resScenarioA.environment?.score, 'Rating:', resScenarioA.environment?.rating);
    if (resScenarioA.dataSource !== 'REDIS_FAST_CACHE') {
        throw new Error(`Expected REDIS_FAST_CACHE, got ${resScenarioA.dataSource}`);
    }

    // Verify key exists in Redis/cache
    const { getCache } = await import('../server/redisClient.js');
    const cached = await getCache('live_telemetry_cache');
    console.log('Redis Key "live_telemetry_cache" verified present:', Boolean(cached));
    if (!cached) throw new Error('Redis cache key missing');

    // TEST 5: Sensor UNPLUGGED on ESP32 -> Returns PREVIOUS MONGO DB VALUE
    console.log('\n--- TEST 5: Individual Sensor UNPLUGGED on ESP32 ---');
    // Simulate ESP32 packet with temperature unplugged (null) and pH unplugged (null)
    ingestSensorData({
        node: 1,
        temperature: null, // UNPLUGGED DHT22
        humidity: null,
        lux: 650.0,
        co2: 400,
        gasDetected: false,
        rainDetected: false
    });
    ingestSensorData({
        node: 2,
        ph: null, // UNPLUGGED pH sensor
        tds_ppm: 230,
        turbidity_ntu: 3,
        soil_moisture: null // UNPLUGGED Soil sensor
    });

    const resUnplugged = await getDynamicTelemetry(true);
    console.log('Unplugged Temp (filled from previous DB):', resUnplugged.temperature);
    console.log('Unplugged pH (filled from previous DB):', resUnplugged.ph);
    console.log('Unplugged Soil (filled from previous DB):', resUnplugged.soil_moisture);
    console.log('Active Lux (live value retained):', resUnplugged.lux);
    console.log('Overall Environment Score:', resUnplugged.environment?.score, 'Rating:', resUnplugged.environment?.rating);

    if (resUnplugged.temperature === null || resUnplugged.ph === null) {
        throw new Error('Unplugged sensor did not fall back to previous MongoDB values!');
    }
    if (resUnplugged.lux !== 650.0) {
        throw new Error('Live plugged-in sensor value was not preserved!');
    }

    console.log('\n>>> ALL 5 TESTS (INCLUDING SENSOR UNPLUGGED PREVIOUS MONGO DB VALUES) PASSED! <<<\n');
    await closeMongo();
    if (redis) redis.disconnect();
    process.exit(0);
}

runTests().catch(err => {
    console.error('Test execution failed:', err);
    process.exit(1);
});
