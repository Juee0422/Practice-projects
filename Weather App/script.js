const API_KEY = "794e711f9ab948c09d3d5b8af2874726";

const searchInput = document.getElementById("searchInput");

const locationEl = document.getElementById("location");

const tempEl = document.getElementById("temperature");

const conditionEl = document.getElementById("condition");

const feelsLikeEl = document.getElementById("feelsLike");

const humidityEl = document.getElementById("humidity");

const windEl = document.getElementById("windSpeed");

const pressureEl = document.getElementById("pressure");

const visibilityEl = document.getElementById("visibility");

const sunriseEl = document.getElementById("sunrise");

const sunsetEl = document.getElementById("sunset");

const hero = document.getElementById("hero");

const weatherIcon = document.getElementById("weatherIcon");

searchInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    getWeather(searchInput.value);
  }
});

async function getWeather(city) {
  try {
    const response = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${API_KEY}&units=metric`,
    );

    const data = await response.json();
    console.log(data);
    if (data.cod !== 200) {
      console.log(data);

      alert(data.message || "Place not found");

      return;
    }

    locationEl.textContent = `${data.name}, ${data.sys.country}`;

    tempEl.textContent = `${Math.round(data.main.temp)}°`;

    conditionEl.textContent = data.weather[0].main;

    feelsLikeEl.textContent = `${Math.round(data.main.feels_like)}°C`;

    humidityEl.textContent = `${data.main.humidity}%`;

    windEl.textContent = `${data.wind.speed} km/h`;

    pressureEl.textContent = `${data.main.pressure} hPa`;

    visibilityEl.textContent = `${data.visibility / 1000} km`;

    sunriseEl.textContent = formatTime(data.sys.sunrise);

    sunsetEl.textContent = formatTime(data.sys.sunset);

    changeBackground(data.weather[0].main);

    changeIcon(data.weather[0].main);
  } catch (error) {
    console.log(error);

    alert("Something went wrong");
  }
}

function formatTime(timestamp) {
  const date = new Date(timestamp * 1000);

  return date.toLocaleTimeString(
    [],

    {
      hour: "2-digit",

      minute: "2-digit",
    },
  );
}

function changeBackground(weather) {
  if (weather === "Clear") {
    hero.style.backgroundImage =
      "url('https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=2000&auto=format&fit=crop')";
  } else if (weather === "Rain") {
    hero.style.backgroundImage =
      "url('https://images.unsplash.com/photo-1515694346937-94d85e41e6f0?q=80&w=2000&auto=format&fit=crop')";
  } else if (weather === "Snow") {
    hero.style.backgroundImage =
      "url('https://images.unsplash.com/photo-1517299321609-52687d1bc55a?q=80&w=2000&auto=format&fit=crop')";
  } else {
    hero.style.backgroundImage =
      "url('https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?q=80&w=2000&auto=format&fit=crop')";
  }
}

function changeIcon(weather) {
  weatherIcon.className = "fa-solid";

  if (weather === "Clear") {
    weatherIcon.classList.add("fa-sun");
  } else if (weather === "Rain") {
    weatherIcon.classList.add("fa-cloud-rain");
  } else if (weather === "Snow") {
    weatherIcon.classList.add("fa-snowflake");
  } else if (weather === "Thunderstorm") {
    weatherIcon.classList.add("fa-cloud-bolt");
  } else {
    weatherIcon.classList.add("fa-cloud");
  }
}

getWeather("Tokyo");
