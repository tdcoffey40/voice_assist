// Store and load selected voice in localStorage
function storeSelectedVoice(voice) {
  if (!voice) return;
  localStorage.setItem('selectedVoiceURI', voice.voiceURI);
}

function loadStoredVoice(voices) {
  const uri = localStorage.getItem('selectedVoiceURI');
  if (!uri) return null;
  return voices.find(v => v.voiceURI === uri) || null;
}

const PAUSE_LENGTH = 1000; // ms
const START_COMMAND = 'hey computer';

let recognition;
let isListening = false;
let commandText = '';
let pauseTimer = null;


// Initialize Speech Recognition
function initSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    alert('Web Speech API is not supported in this browser.');
    return;
  }
  recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = 'en-US';

  console.log('Speech Recognition initialized.');
  console.log('Listening...');

  recognition.onresult = (event) => {
    console.log('Speech result received.');
    let transcript = '';
    for (let i = event.resultIndex; i < event.results.length; ++i) {
      transcript += event.results[i][0].transcript;
    }
    if (transcript.toLowerCase().includes(START_COMMAND)) {
      // Start capturing after the trigger phrase
      const idx = transcript.toLowerCase().indexOf(START_COMMAND) + START_COMMAND.length;
      commandText = transcript.slice(idx).trim();
      isListening = true;
      resetPauseTimer();
    } else if (isListening) {
      // Only append if listening
      commandText += ' ' + transcript.trim();
      resetPauseTimer();
    }
  };

  recognition.onend = () => {
    // Always restart recognition to keep listening
    recognition.start();
  };
}


function resetPauseTimer() {
  if (pauseTimer) clearTimeout(pauseTimer);
  pauseTimer = setTimeout(() => {
    if (isListening) {
      // Only send if commandText is not empty
      const cmd = commandText.trim();
      if (cmd) {
        console.log('Captured command:', cmd);
        sendCommandToBackend(cmd);
      }
      // Reset for next trigger
      isListening = false;
      commandText = '';
    }
  }, PAUSE_LENGTH);
}

function startListening() {
  console.log('Listening...');
  if (!recognition) initSpeechRecognition();
  commandText = '';
  isListening = false;
  if (pauseTimer) clearTimeout(pauseTimer);
  recognition.start();
}

function getCommandText() {
  return commandText.trim();
}


// --- Advanced Voice Selection for Browser Speech Synthesis ---
let availableVoices = [];
let selectedVoice = null;

function loadVoicesAndUI() {
  const synth = window.speechSynthesis;
  function setVoices() {
    availableVoices = synth.getVoices();
    // Try to load stored voice, else pick best
    selectedVoice = loadStoredVoice(availableVoices) || pickBestVoice();
    renderVoiceSelector();
  }
  if (synth.onvoiceschanged !== undefined) {
    synth.onvoiceschanged = setVoices;
  }
  setVoices();
}

function pickBestVoice() {
  // Prefer neural, enhanced, or natural voices, then en-US, then default
  if (!availableVoices.length) return null;
  const prefer = [
    /neural|enhanced|premium|natural/i,
    /en[-_]us/i,
  ];
  for (const regex of prefer) {
    const v = availableVoices.find(voice => regex.test(voice.name) || regex.test(voice.voiceURI));
    if (v) return v;
  }
  return availableVoices.find(v => v.default) || availableVoices[0];
}


function renderVoiceSelector() {
  // Always render the selector, label, and play button together
  const wrapper = document.getElementById('voice-selector-wrapper');
  if (!wrapper) return;
  let sel = document.getElementById('voiceSelector');
  let label = wrapper.querySelector('.voice-label');
  let sampleBtn = document.getElementById('voiceSampleBtn');
  // Clear select options
  if (sel) sel.innerHTML = '';
  availableVoices.forEach((voice, i) => {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = `${voice.name} (${voice.lang})${voice.default ? ' [default]' : ''}`;
    if (voice === selectedVoice) opt.selected = true;
    sel.appendChild(opt);
  });
  // Ensure play sample button exists and is after the select
  if (!sampleBtn) {
    sampleBtn = document.createElement('button');
    sampleBtn.id = 'voiceSampleBtn';
    sampleBtn.textContent = '▶';
    sampleBtn.title = 'Play sample';
    sampleBtn.style.marginLeft = '8px';
    sampleBtn.style.background = '#222';
    sampleBtn.style.color = '#0ff';
    sampleBtn.style.border = 'none';
    sampleBtn.style.borderRadius = '8px';
    sampleBtn.style.cursor = 'pointer';
    sampleBtn.style.fontSize = '1.1em';
    sampleBtn.style.padding = '2px 10px';
    sampleBtn.style.transition = 'background 0.2s';
    sampleBtn.onmouseenter = () => sampleBtn.style.background = '#333';
    sampleBtn.onmouseleave = () => sampleBtn.style.background = '#222';
    sel.insertAdjacentElement('afterend', sampleBtn);
    sampleBtn.addEventListener('click', () => {
      const idx = sel.selectedIndex;
      const v = availableVoices[idx];
      if (v) {
        const utter = new SpeechSynthesisUtterance('This is a sample of my voice.');
        utter.voice = v;
        window.speechSynthesis.speak(utter);
      }
    });
  }
  sel.onchange = () => {
    const idx = sel.selectedIndex;
    selectedVoice = availableVoices[idx];
    storeSelectedVoice(selectedVoice);
  };
  // Always keep selectedVoice in sync
  if (sel.selectedIndex >= 0) selectedVoice = availableVoices[sel.selectedIndex];
}

window.addEventListener('DOMContentLoaded', loadVoicesAndUI);

function playAudioFromBase64(base64, mime) {
  const audio = new Audio();
  audio.src = `data:${mime};base64,${base64}`;
  audio.play().catch(e => console.error('Audio playback error:', e));
}


function speakOrDisplay(text, audioBase64, audioMime) {
  if (window.voiceResponseMode && window.voiceResponseMode() === 'display') {
    window.showResponse && window.showResponse(text);
    return;
  }
  window.hideResponse && window.hideResponse();
  if (audioBase64 && audioMime) {
    playAudioFromBase64(audioBase64, audioMime);
    return;
  }
  // Always use the currently selected voice
  console.log('[speak] Called with:', text, selectedVoice);
  try {
    const synth = window.speechSynthesis;
    if (!synth) {
      alert('Speech Synthesis not supported in this browser.');
      console.error('[speak] Speech Synthesis not supported');
      return;
    }
    if (!text || typeof text !== 'string') {
      console.error('[speak] Invalid text:', text);
      return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    if (selectedVoice) utter.voice = selectedVoice;
    utter.onerror = (e) => {
      console.error('[speak] Speech synthesis error:', e);
    };
    utter.onstart = () => {
      console.log('[speak] Speech synthesis started');
    };
    utter.onend = () => {
      console.log('[speak] Speech synthesis ended');
    };
    synth.speak(utter);
  } catch (err) {
    console.error('[speak] Exception:', err);
  }
}

function sendCommandToBackend(command) {
  // Use the backend server URL and port (adjust if needed)
  fetch('http://localhost:3000/command', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ command }),
  })
    .then((response) => response.json())
    .then((data) => {
      console.log('Response from backend:', data);
      if (data.response) {
        if (data.audio && data.audio_mime) {
          speakOrDisplay(data.response, data.audio, data.audio_mime);
        } else {
          speakOrDisplay(data.response);
        }
      } else if (data.status === 'success') {
        speakOrDisplay('Command processed successfully.');
      } else {
        speakOrDisplay('There was an error processing your command.');
      }
    })
    .catch((error) => {
      console.error('Error sending command to backend:', error);
      speak('Failed to send command to the server.');
    });
}