
const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

async function getWeather(location) {
  try {
    // For demo: use a fixed location if none provided
    const city = location || 'New York';
    console.log('[getWeather] Looking up city:', city);
    // Geocoding API to get lat/lon
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
    const geoRes = await fetch(geoUrl);
    if (!geoRes.ok) {
      console.error('[getWeather] Geocoding API error:', geoRes.status, geoRes.statusText);
      return `Sorry, I couldn't reach the geocoding service.`;
    }
    const geoData = await geoRes.json();
    if (!geoData.results || !geoData.results[0]) {
      console.error('[getWeather] No results for city:', city, geoData);
      return `Sorry, I couldn't find weather for ${city}.`;
    }
    const { latitude, longitude, name, country } = geoData.results[0];
    // Weather API: Fahrenheit, hourly and daily forecast
    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true&temperature_unit=fahrenheit&hourly=temperature_2m,weathercode&daily=temperature_2m_max,temperature_2m_min,weathercode&forecast_days=3&timezone=auto`;
    const weatherRes = await fetch(weatherUrl);
    if (!weatherRes.ok) {
      console.error('[getWeather] Weather API error:', weatherRes.status, weatherRes.statusText);
      return `Sorry, I couldn't reach the weather service for ${name}, ${country}.`;
    }
    const weatherData = await weatherRes.json();
    if (!weatherData.current_weather) {
      console.error('[getWeather] No current weather for:', name, country, weatherData);
      return `Sorry, I couldn't get the weather for ${name}, ${country}.`;
    }
    const { temperature } = weatherData.current_weather;
    // User-friendly current temp
    let response = `Right now in ${name}, ${country}, it's ${Math.round(temperature)}°F.`;
    // Short forecast: next 4 hours
    let forecastMsg = '';
    if (weatherData.hourly && weatherData.hourly.temperature_2m && weatherData.hourly.time) {
      const now = new Date();
      const hours = weatherData.hourly.time.map(t => new Date(t));
      let forecast = [];
      for (let i = 0; i < hours.length; i++) {
        if (hours[i] > now && forecast.length < 4) {
          forecast.push({
            time: hours[i].toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }),
            temp: Math.round(weatherData.hourly.temperature_2m[i])
          });
        }
      }
      if (forecast.length) {
        forecastMsg = ' Next few hours:';
        forecast.forEach(f => {
          forecastMsg += ` ${f.time}: ${f.temp}°F;`;
        });
      }
    }
    // Multi-day forecast (next 3 days)
    let dailyMsg = '';
    if (weatherData.daily && weatherData.daily.temperature_2m_max && weatherData.daily.temperature_2m_min && weatherData.daily.time) {
      dailyMsg = ' Upcoming days:';
      for (let i = 0; i < weatherData.daily.time.length; i++) {
        const date = new Date(weatherData.daily.time[i]);
        const day = date.toLocaleDateString(undefined, { weekday: 'short' });
        const hi = Math.round(weatherData.daily.temperature_2m_max[i]);
        const lo = Math.round(weatherData.daily.temperature_2m_min[i]);
        dailyMsg += ` ${day}: High ${hi}°F, Low ${lo}°F;`;
      }
    }
    return response + forecastMsg + dailyMsg;
  } catch (err) {
    console.error('[getWeather] Exception:', err);
    return "Sorry, I couldn't get the weather right now (internal error).";
  }
}

module.exports = async function getWeatherSkill(req, res) {
  try {
    let location = req.skillArg || '';
    // Remove leading filler words/phrases (case-insensitive)
    location = location.trim().replace(/^(like|for|in|at|of|about|on|to|from|right now|today|currently)\s+/i, '');
    // Remove any trailing filler words
    location = location.replace(/\s+(right now|today|currently)$/i, '');
    location = location.trim();
    if (!location) {
      res.json({ response: "Please specify a city for the weather." });
      return;
    }
    const weather = await getWeather(location);
    res.json({ response: weather });
  } catch (e) {
    console.error('[getWeatherSkill] Exception:', e);
    res.json({ response: "Sorry, I couldn't get the weather right now (internal error)." });
  }
};
