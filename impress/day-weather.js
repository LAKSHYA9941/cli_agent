const STORAGE_KEY = "afterglow-weather-diary-v1";
const moods = {
  sunny: {
    label: "Sunbreak",
    title: "Some light found its way in.",
    description: "Let yourself keep a little of that warmth.",
    prompt: "What small thing brought a bit of light?",
  },
  mixed: {
    label: "A mixed sky",
    title: "A day can hold two truths.",
    description: "You don't have to pick just one feeling.",
    prompt: "What two things can both be true about today?",
  },
  rainy: {
    label: "Soft rain",
    title: "You made room for a hard day.",
    description: "You don't have to turn it into a lesson.",
    prompt: "What would have made today feel a little gentler?",
  },
  stormy: {
    label: "Passing storm",
    title: "You got yourself through it.",
    description: "That counts, even if that's all you did.",
    prompt: "What helped you make it through the hardest bit?",
  },
  starry: {
    label: "Quiet stars",
    title: "Not every day needs to be loud.",
    description: "Some days are meant to be held softly.",
    prompt: "What quiet moment would you like to keep?",
  },
  forming: {
    label: "Still forming",
    title: "It's okay not to know yet.",
    description: "You can leave the forecast unfinished.",
    prompt: "Where should we start? What's still on your mind?",
  },
};

const skyCard = document.querySelector("#sky-card");
const skyTitle = document.querySelector("#sky-title");
const skyDescription = document.querySelector("#sky-description");
const forecastLabel = document.querySelector("#forecast-label");
const options = document.querySelector("#weather-options");
const reflectionForm = document.querySelector("#reflection-form");
const dayPrompt = document.querySelector("#day-prompt");
const dayNote = document.querySelector("#day-note");
const characterCount = document.querySelector("#character-count");
const saveLabel = document.querySelector("#save-label");
const saveStatus = document.querySelector("#save-status");
const postcard = document.querySelector("#postcard");
const postcardMessage = document.querySelector("#postcard-message");
const diary = document.querySelector("#weather-diary");
const diaryList = document.querySelector("#diary-list");

let selectedMood = null;
let entries = loadEntries();

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(dateKey, options = { weekday: "long", month: "long", day: "numeric" }) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en", options).format(new Date(year, month - 1, day));
}

function loadEntries() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
    return Object.fromEntries(
      Object.entries(saved).filter(
        ([date, entry]) =>
          /^\d{4}-\d{2}-\d{2}$/.test(date) &&
          entry &&
          Object.hasOwn(moods, entry.mood) &&
          typeof entry.note === "string",
      ),
    );
  } catch (error) {
    console.warn("Could not read the saved weather diary.", error);
    return {};
  }
}

function saveEntries(nextEntries) {
  const recentEntries = Object.fromEntries(
    Object.entries(nextEntries)
      .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
      .slice(0, 30),
  );
  localStorage.setItem(STORAGE_KEY, JSON.stringify(recentEntries));
  entries = recentEntries;
}

function setMood(moodKey) {
  const mood = moods[moodKey];
  if (!mood) return;

  const previousMood = selectedMood;
  selectedMood = moodKey;
  skyCard.dataset.weather = moodKey;
  skyTitle.textContent = mood.title;
  skyDescription.textContent = mood.description;
  forecastLabel.textContent = `TODAY'S SKY: ${mood.label.toUpperCase()}`;
  dayPrompt.textContent = mood.prompt;
  reflectionForm.hidden = false;
  saveStatus.textContent = "";

  for (const button of options.querySelectorAll(".weather-option")) {
    button.setAttribute("aria-pressed", String(button.dataset.weather === moodKey));
  }

  const todayEntry = entries[localDateKey()];
  saveLabel.textContent = todayEntry ? "Update today's postcard" : "Keep this little moment";
  postcard.hidden = !todayEntry || todayEntry.mood !== moodKey;
  if (previousMood !== moodKey) {
    if (todayEntry?.mood === moodKey) {
      dayNote.value = todayEntry.note;
      renderPostcard(todayEntry);
    } else if (previousMood === null || todayEntry?.mood === previousMood) {
      dayNote.value = "";
    }
  }
  updateCharacterCount();
}

function updateCharacterCount() {
  characterCount.textContent = `${dayNote.value.length} / 400`;
}

function renderPostcard(entry) {
  postcardMessage.textContent = entry.note || "Some days, naming the weather is the whole story.";
}

function renderDiary() {
  const today = localDateKey();
  const olderEntries = Object.entries(entries)
    .filter(([date]) => date !== today)
    .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
    .slice(0, 6);

  diary.hidden = olderEntries.length === 0;
  diaryList.replaceChildren();
  for (const [date, entry] of olderEntries) {
    const card = document.createElement("article");
    card.className = "diary-entry";

    const dateLabel = document.createElement("span");
    dateLabel.className = "diary-entry-date";
    dateLabel.textContent = formatDate(date, { month: "short", day: "numeric" });

    const moodLabel = document.createElement("strong");
    moodLabel.className = "diary-entry-mood";
    moodLabel.textContent = moods[entry.mood].label;

    const note = document.createElement("span");
    note.className = "diary-entry-note";
    note.textContent = entry.note || "A feeling, given a name.";

    card.append(dateLabel, moodLabel, note);
    diaryList.append(card);
  }
}

options.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-weather]");
  if (button) setMood(button.dataset.weather);
});

dayNote.addEventListener("input", updateCharacterCount);

reflectionForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!selectedMood || !moods[selectedMood]) {
    saveStatus.textContent = "Choose the sky that feels closest first.";
    return;
  }

  const today = localDateKey();
  const entry = {
    mood: selectedMood,
    note: dayNote.value.trim(),
  };
  const nextEntries = { ...entries, [today]: entry };

  try {
    saveEntries(nextEntries);
  } catch (error) {
    console.warn("Could not save the weather postcard.", error);
    saveStatus.textContent = "This browser couldn't save your postcard. Check its storage settings and try again.";
    return;
  }

  postcard.hidden = false;
  renderPostcard(entry);
  saveLabel.textContent = "Update today's postcard";
  saveStatus.textContent = "Kept gently on this device.";
  renderDiary();
});

document.querySelector("#sky-date").textContent = formatDate(localDateKey());
renderDiary();

const savedToday = entries[localDateKey()];
if (savedToday) setMood(savedToday.mood);
