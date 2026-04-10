const urlInput = document.getElementById("urlInput");
const fetchBtn = document.getElementById("fetchBtn");
const loader = document.getElementById("loader");
const errorMessage = document.getElementById("errorMessage");
const videoCard = document.getElementById("videoCard");
const videoThumbnail = document.getElementById("videoThumbnail");
const videoTitle = document.getElementById("videoTitle");
const videoAuthor = document.getElementById("videoAuthor");
const videoViews = document.getElementById("videoViews");
const videoDuration = document.getElementById("videoDuration");
const downloadButtons = document.querySelectorAll("[data-quality][data-format]");
const counters = document.querySelectorAll(".counter");
const faqItems = document.querySelectorAll(".faq-item");
const themeToggle = document.getElementById("themeToggle");
const revealItems = document.querySelectorAll(".reveal");

function showLoader(show) {
  loader.classList.toggle("hidden", !show);
}

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.classList.remove("hidden");
}

function hideError() {
  errorMessage.classList.add("hidden");
  errorMessage.textContent = "";
}

function showVideoCard(show) {
  videoCard.classList.toggle("hidden", !show);
}

function formatViews(views) {
  const number = Number(views || 0);
  if (number >= 1_000_000_000) return `${(number / 1_000_000_000).toFixed(1)}B`;
  if (number >= 1_000_000) return `${(number / 1_000_000).toFixed(1)}M`;
  if (number >= 1_000) return `${(number / 1_000).toFixed(1)}K`;
  return `${number}`;
}

function formatDuration(seconds) {
  const total = Number(seconds || 0);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;

  if (h > 0) {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(
      2,
      "0"
    )}:${String(s).padStart(2, "0")}`;
  }

  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

async function fetchVideo() {
  const url = urlInput.value.trim();
  hideError();
  showVideoCard(false);

  if (!url) {
    showError("Please enter a YouTube URL.");
    return;
  }

  try {
    showLoader(true);
    const response = await fetch(`/api/info?url=${encodeURIComponent(url)}`);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Unable to fetch video information.");
    }

    videoThumbnail.src = data.thumbnail || "";
    videoThumbnail.alt = data.title || "Video thumbnail";
    videoTitle.textContent = data.title || "Untitled";
    videoAuthor.textContent = data.author || "Unknown";
    videoViews.textContent = `${formatViews(data.views)} views`;
    videoDuration.textContent = formatDuration(data.duration);

    showVideoCard(true);
  } catch (error) {
    showError(error.message || "Something went wrong.");
  } finally {
    showLoader(false);
  }
}

function downloadVideo(quality, format) {
  hideError();
  const url = urlInput.value.trim();

  if (!url) {
    showError("Please enter a YouTube URL before downloading.");
    return;
  }

  const query = new URLSearchParams({
    url,
    quality,
    format
  });

  window.open(`/api/download?${query.toString()}`, "_blank");
}

fetchBtn.addEventListener("click", fetchVideo);

urlInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    fetchVideo();
  }
});

downloadButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const quality = button.dataset.quality;
    const format = button.dataset.format;
    downloadVideo(quality, format);
  });
});

function animateCounter(counterElement) {
  const target = Number(counterElement.dataset.target || 0);
  const duration = 900;
  const frameTime = 16;
  const totalFrames = Math.max(1, Math.round(duration / frameTime));
  let frame = 0;

  const timer = setInterval(() => {
    frame += 1;
    const progress = frame / totalFrames;
    const value = Math.round(target * progress);
    counterElement.textContent = String(value);

    if (frame >= totalFrames) {
      counterElement.textContent = String(target);
      clearInterval(timer);
    }
  }, frameTime);
}

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        animateCounter(entry.target);
        obs.unobserve(entry.target);
      });
    },
    { threshold: 0.6 }
  );

  counters.forEach((counter) => observer.observe(counter));
} else {
  counters.forEach((counter) => animateCounter(counter));
}

faqItems.forEach((item) => {
  const button = item.querySelector(".faq-question");
  const answer = item.querySelector(".faq-answer");

  button.addEventListener("click", () => {
    const isOpen = item.classList.contains("active");

    faqItems.forEach((other) => {
      other.classList.remove("active");
      const otherAnswer = other.querySelector(".faq-answer");
      otherAnswer.style.maxHeight = "0px";
    });

    if (!isOpen) {
      item.classList.add("active");
      answer.style.maxHeight = `${answer.scrollHeight}px`;
    }
  });
});

if (themeToggle) {
  const savedTheme = localStorage.getItem("theme");
  if (savedTheme === "light") {
    document.body.classList.add("light");
    themeToggle.innerHTML = '<i class="fa-solid fa-sun"></i>';
  }

  themeToggle.addEventListener("click", () => {
    const isLight = document.body.classList.toggle("light");
    localStorage.setItem("theme", isLight ? "light" : "dark");
    themeToggle.innerHTML = isLight
      ? '<i class="fa-solid fa-sun"></i>'
      : '<i class="fa-solid fa-moon"></i>';
  });
}

if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("show");
        obs.unobserve(entry.target);
      });
    },
    { threshold: 0.2 }
  );

  revealItems.forEach((item) => revealObserver.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("show"));
}
