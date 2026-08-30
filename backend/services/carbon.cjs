// backend/services/carbon.cjs
const axios = require("axios");

// Simple in-memory cache
let cache = {};
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

async function fetchElectricityMaps(lat, lon) {
  try {
    const url = `https://api.electricitymap.org/v3/carbon-intensity/latest?lat=${lat}&lon=${lon}`;

    const res = await axios.get(url, {
      headers: {
        "auth-token": process.env.ELECTRICITY_MAPS_API_KEY || ""
      }
    });

    return res.data.carbonIntensity;
  } catch (err) {
    console.log("⚠ ElectricityMaps error, using fallback:", err.response?.data || err.message);
    return null;
  }
}

async function getCarbonIntensity(lat, lon) {
  const key = `${lat},${lon}`;
  const now = Date.now();

  // Return cached value if still valid
  if (cache[key] && now - cache[key].timestamp < CACHE_TTL) {
    return cache[key].value;
  }

  // Call API
  const carbon = await fetchElectricityMaps(lat, lon);

  // Save to cache
  cache[key] = {
    value: carbon || 120, // fallback default
    timestamp: now
  };

  return cache[key].value;
}

module.exports = { getCarbonIntensity };
