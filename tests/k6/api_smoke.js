import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 5,
  duration: '15s',
  thresholds: {
    http_req_duration: ['p(95)<400'],
    checks: ['rate==1.0'],
  },
};

const BASE_URL = __ENV.API_URL || 'http://127.0.0.1:8000';
const JSON_HEADERS = { headers: { 'Content-Type': 'application/json' } };

export default function () {
  const health = http.get(`${BASE_URL}/health`);
  check(health, {
    'health is 200': (r) => r.status === 200,
    'model is loaded': (r) => r.json('model_loaded') === true,
  });

  const opts = http.get(`${BASE_URL}/options`);
  check(opts, {
    'options is 200': (r) => r.status === 200,
    'options has makes': (r) => Array.isArray(r.json('makes')) && r.json('makes').length > 0,
  });

  const predict = http.post(
    `${BASE_URL}/predict`,
    JSON.stringify({
      make: 'Toyota',
      model: 'Camry',
      trim: 'SE',
      year: 2021,
      mileage_miles: 45000,
      fuel: 'Gasoline',
      transmission: 'Automatic',
      drivetrain: 'Front-wheel Drive',
      body_type: 'Sedan',
    }),
    JSON_HEADERS
  );
  check(predict, {
    'predict is 200': (r) => r.status === 200,
    'predict has valid USD': (r) => r.json('estimated_price_usd') >= 1000,
  });

  const curve = http.post(
    `${BASE_URL}/curve`,
    JSON.stringify({
      make: 'Toyota',
      model: 'Camry',
      trim: 'SE',
      year: 2021,
      mileage_miles: 45000,
      vary: 'mileage',
    }),
    JSON_HEADERS
  );
  check(curve, {
    'curve is 200': (r) => r.status === 200,
    'curve returns points': (r) => Array.isArray(r.json('points')) && r.json('points').length >= 10,
  });

  const invalid = http.post(
    `${BASE_URL}/predict`,
    JSON.stringify({
      make: 'Toyota',
      model: 'Camry',
      year: 1800,
      mileage_miles: -10,
    }),
    JSON_HEADERS
  );
  check(invalid, {
    'invalid input returns 422': (r) => r.status === 422,
  });

  sleep(0.2);
}
