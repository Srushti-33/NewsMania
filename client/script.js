// News sources
const sources = {
  toi: "Times of India",
  ht: "Hindustan Times",
  express: "Indian Express",
  hindu: "The Hindu"
};

// Speech synthesis setup
let speechSynthesis = window.speechSynthesis;
let currentSpeech = null;
let voices = [];
let speechRate = 1.0;
let speechPitch = 1.0;
let selectedVoice = null;

// Real-time news loader with refresh
let newsRefreshInterval = null;
const REFRESH_INTERVAL = 300000; // 5 minutes
let allArticles = [];
let filteredArticles = [];

// DOM Content Loaded
document.addEventListener('DOMContentLoaded', () => {
  // Initialize speech synthesis
  initSpeechSynthesis();
  
  // Load news
  loadAllNews();
  
  // Set up auto-refresh toggle
  document.getElementById('autoRefresh').addEventListener('change', toggleAutoRefresh);
  
  // Set up speech rate/pitch controls
  document.getElementById('speechRate').addEventListener('input', updateSpeechSettings);
  document.getElementById('speechPitch').addEventListener('input', updateSpeechSettings);
  document.getElementById('voiceSelect').addEventListener('change', updateVoice);
});

// Initialize speech synthesis
function initSpeechSynthesis() {
  if (!('speechSynthesis' in window)) {
    console.warn("Text-to-speech not supported in this browser");
    document.querySelectorAll('[onclick^="readAloud"]').forEach(btn => {
      btn.disabled = true;
      btn.title = "Text-to-speech not supported in your browser";
    });
    return;
  }

  // Load voices
  speechSynthesis.onvoiceschanged = () => {
    voices = speechSynthesis.getVoices();
    populateVoiceList();
  };

  // Load voices immediately if already available
  voices = speechSynthesis.getVoices();
  if (voices.length > 0) {
    populateVoiceList();
  }
}

// Populate voice selection dropdown
function populateVoiceList() {
  const voiceSelect = document.getElementById('voiceSelect');
  voiceSelect.innerHTML = '';
  
  voices.forEach(voice => {
    const option = document.createElement('option');
    option.textContent = `${voice.name} (${voice.lang})`;
    option.setAttribute('data-name', voice.name);
    voiceSelect.appendChild(option);
  });
  
  // Select a default voice (preferably English)
  const defaultVoice = voices.find(voice => voice.lang.includes('en')) || voices[0];
  if (defaultVoice) {
    selectedVoice = defaultVoice;
    const voiceIndex = voices.findIndex(voice => voice.name === defaultVoice.name);
    voiceSelect.selectedIndex = voiceIndex;
  }
}

// Update speech settings from controls
function updateSpeechSettings() {
  speechRate = parseFloat(document.getElementById('speechRate').value);
  speechPitch = parseFloat(document.getElementById('speechPitch').value);
  
  document.getElementById('rateValue').textContent = speechRate.toFixed(1);
  document.getElementById('pitchValue').textContent = speechPitch.toFixed(1);
  
  if (currentSpeech) {
    currentSpeech.utterance.rate = speechRate;
    currentSpeech.utterance.pitch = speechPitch;
  }
}

// Update selected voice
function updateVoice() {
  const selectedOption = document.getElementById('voiceSelect').selectedOptions[0];
  const voiceName = selectedOption.getAttribute('data-name');
  selectedVoice = voices.find(voice => voice.name === voiceName);
  
  if (currentSpeech) {
    currentSpeech.utterance.voice = selectedVoice;
  }
}

// Open speech controls modal
function openSpeechControls() {
  const modal = new bootstrap.Modal(document.getElementById('speechControlsModal'));
  modal.show();
}

// Load all news from all sources
function loadAllNews() {
  const container = document.getElementById('news-cards');
  container.innerHTML = `
    <div class="col-12 text-center py-5">
      <div class="loading-spinner text-primary"></div>
      <p class="mt-2">Loading latest news...</p>
    </div>
  `;

  // Clear previous interval if exists
  if (newsRefreshInterval) {
    clearInterval(newsRefreshInterval);
  }

  // Load immediately
  fetchNews();

  // Set up periodic refresh if auto-refresh is enabled
  if (document.getElementById('autoRefresh').checked) {
    newsRefreshInterval = setInterval(fetchNews, REFRESH_INTERVAL);
  }
}

// Toggle auto-refresh
function toggleAutoRefresh(e) {
  if (e.target.checked) {
    // Start refresh interval
    newsRefreshInterval = setInterval(fetchNews, REFRESH_INTERVAL);
  } else {
    // Clear refresh interval
    if (newsRefreshInterval) {
      clearInterval(newsRefreshInterval);
      newsRefreshInterval = null;
    }
  }
}

// Fetch news from all sources
async function fetchNews() {
  try {
    const sourcesRequests = Object.entries(sources).map(([key, name]) => 
      fetch(`http://localhost:5000/enhanced-news/${key}`)
        .then(res => {
          if (!res.ok) throw new Error(`${name} failed to load`);
          return res.json();
        })
        .catch(err => {
          console.error(`Error loading ${name}:`, err);
          return [];
        })
    );

    const results = await Promise.all(sourcesRequests);
    allArticles = results.flat();
    filteredArticles = [...allArticles];
    
    // Sort by date (newest first)
    filteredArticles.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
    
    displayNews();
  } catch (err) {
    const container = document.getElementById('news-cards');
    container.innerHTML = `
      <div class="col-12 alert alert-danger">
        <strong>Error:</strong> Failed to load news. ${err.message}
        <button onclick="loadAllNews()" class="btn btn-sm btn-danger ms-2">Retry</button>
      </div>
    `;
  }
}

// Display news articles
function displayNews() {
  const container = document.getElementById('news-cards');
  
  if (!filteredArticles || filteredArticles.length === 0) {
    container.innerHTML = `
      <div class="col-12 alert alert-warning">
        No news articles found. Try refreshing or changing filters.
        <button onclick="loadAllNews()" class="btn btn-sm btn-warning ms-2">Refresh</button>
      </div>
    `;
    return;
  }

  container.innerHTML = filteredArticles.map(article => `
    <div class="col" id="article-${article.id}">
      <div class="card h-100 news-card">
        <img src="${article.image}" class="card-img-top" alt="${article.title}" 
             onerror="this.src='https://via.placeholder.com/600x400.png?text=No+Image'">
        <span class="badge bg-primary category-badge">${article.category}</span>
        <div class="card-body">
          <h5 class="card-title">${article.title}</h5>
          <p class="card-text text-muted">
            <small>${new Date(article.pubDate).toLocaleString()} • ${sources[article.source] || article.source}</small>
          </p>
          
          ${article.summary ? `
            <div class="summary-box">
              <p><strong>Summary:</strong> ${article.summary}</p>
            </div>
          ` : ''}
          
          <div class="d-flex flex-wrap gap-2 mt-3">
            <a href="${article.link}" class="btn btn-sm btn-primary" target="_blank">
              <i class="bi bi-newspaper"></i> Read Full
            </a>
            <button class="btn btn-sm btn-outline-secondary" onclick="summarizeArticle('${article.id}')">
              <i class="bi bi-robot"></i> AI Summary
            </button>
            <button class="btn btn-sm btn-outline-success" onclick="readAloud('${article.id}')">
              <i class="bi bi-volume-up"></i> Listen
            </button>
          </div>
        </div>
      </div>
    </div>
  `).join('');
}

// Filter news by category
function filterNews(category) {
  if (category === 'all') {
    filteredArticles = [...allArticles];
  } else {
    filteredArticles = allArticles.filter(article => 
      article.category.toLowerCase().includes(category.toLowerCase())
    );
  }
  
  // Update active nav link
  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.remove('active');
  });
  event.target.classList.add('active');
  
  displayNews();
}

// Filter news by source
function filterBySource(source) {
  if (source === 'all') {
    filteredArticles = [...allArticles];
  } else {
    filteredArticles = allArticles.filter(article => article.source === source);
  }
  displayNews();
}

// Text-to-Speech Functions
function readAloud(articleId) {
  stopSpeech(); // Stop any current speech
  
  const articleCard = document.getElementById(`article-${articleId}`);
  if (!articleCard) return;
  
  const title = articleCard.querySelector('.card-title').textContent;
  const summary = articleCard.querySelector('.summary-box')?.textContent || '';
  const content = `${title}. ${summary}`;
  
  if (speechSynthesis.speaking) {
    speechSynthesis.cancel();
  }
  
  const utterance = new SpeechSynthesisUtterance(content);
  utterance.rate = speechRate;
  utterance.pitch = speechPitch;
  utterance.volume = 1.0;
  
  if (selectedVoice) {
    utterance.voice = selectedVoice;
  }
  
  // Highlight card while reading
  articleCard.classList.add('reading-aloud');
  document.getElementById('stopSpeechBtn').style.display = 'block';
  
  utterance.onend = () => {
    articleCard.classList.remove('reading-aloud');
    document.getElementById('stopSpeechBtn').style.display = 'none';
    currentSpeech = null;
  };
  
  utterance.onerror = (err) => {
    console.error('Speech error:', err);
    articleCard.classList.remove('reading-aloud');
    document.getElementById('stopSpeechBtn').style.display = 'none';
    currentSpeech = null;
  };
  
  currentSpeech = {
    utterance,
    articleId
  };
  
  speechSynthesis.speak(utterance);
}

function stopSpeech() {
  if (speechSynthesis.speaking) {
    speechSynthesis.cancel();
  }
  if (currentSpeech) {
    document.getElementById(`article-${currentSpeech.articleId}`)?.classList.remove('reading-aloud');
    document.getElementById('stopSpeechBtn').style.display = 'none';
    currentSpeech = null;
  }
}

// Enhanced summarize function
async function summarizeArticle(articleId) {
  const articleCard = document.getElementById(`article-${articleId}`);
  if (!articleCard) return;
  
  const link = articleCard.querySelector('a[target="_blank"]').href;
  const summaryBox = articleCard.querySelector('.summary-box') || 
    articleCard.querySelector('.card-body').insertAdjacentElement('beforeend', 
      document.createElement('div')).classList.add('summary-box');
  
  summaryBox.innerHTML = `
    <div class="d-flex align-items-center">
      <div class="loading-spinner spinner-border-sm me-2"></div>
      <span>Generating AI summary...</span>
    </div>
  `;
  
  try {
    const response = await fetch(`http://localhost:5000/summarize?url=${encodeURIComponent(link)}`);
    if (!response.ok) throw new Error('Summary failed');
    const data = await response.json();
    summaryBox.innerHTML = `<p><strong>AI Summary:</strong> ${data.summary}</p>`;
  } catch (err) {
    summaryBox.innerHTML = `
      <p class="text-danger">
        <i class="bi bi-exclamation-triangle"></i> Failed to generate summary. 
        <button onclick="summarizeArticle('${articleId}')" class="btn btn-link btn-sm p-0 align-baseline">Try again</button>
      </p>
    `;
  }
}