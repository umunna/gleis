// Privacy Modal
const privacyModal = document.getElementById ('privacyModal');
const privacyAccept = document.getElementById ('privacyAccept');
const privacyReject = document.getElementById ('privacyReject');

privacyAccept.addEventListener ('click', function () {
  privacyModal.classList.remove ('active');
  localStorage.setItem ('privacyAccepted', 'true');
});

privacyReject.addEventListener ('click', function () {
  alert (
    'To use all features of this site, you need to accept our privacy policy.'
  );
  privacyModal.classList.remove ('active');
});

// Show privacy modal on first visit
window.addEventListener ('DOMContentLoaded', function () {
  if (!localStorage.getItem ('privacyAccepted')) {
    privacyModal.classList.add ('active');
  }

  // Initialize feature panels
  initFeaturePanels ();
});

// Feature panel functionality
function initFeaturePanels () {
  document
    .getElementById ('mapFeature')
    .addEventListener ('click', function () {
      closeAllPanels ();
      document.getElementById ('mapPanel').classList.add ('active');
    });

  document
    .getElementById ('trainFeature')
    .addEventListener ('click', function () {
      closeAllPanels ();
      document.getElementById ('trainPanel').classList.add ('active');
    });

  document
    .getElementById ('infoFeature')
    .addEventListener ('click', function () {
      closeAllPanels ();
      document.getElementById ('stationInfoPanel').classList.add ('active');
    });
}

function closeAllPanels () {
  document.querySelectorAll ('.feature-panel').forEach (panel => {
    panel.classList.remove ('active');
  });
}

function closePanel (panelId) {
  document.getElementById (panelId).classList.remove ('active');
}

function openNavigationModal () {
  document.getElementById ('navigationModal').classList.add ('active');
}

// Dark mode functionality
const darkModeToggle = document.getElementById ('darkModeToggle');
const darkModeIcon = darkModeToggle.querySelector ('i');

darkModeToggle.addEventListener ('click', function () {
  document.body.classList.toggle ('dark-mode');

  if (document.body.classList.contains ('dark-mode')) {
    darkModeIcon.classList.remove ('fa-moon');
    darkModeIcon.classList.add ('fa-sun');
  } else {
    darkModeIcon.classList.remove ('fa-sun');
    darkModeIcon.classList.add ('fa-moon');
  }
});

// Text size functionality
const textSizeIncrease = document.getElementById ('textSizeIncrease');
const textSizeDecrease = document.getElementById ('textSizeDecrease');
let textSizeState = 0;

textSizeIncrease.addEventListener ('click', function () {
  // Remove all text size classes
  document.body.classList.remove ('large-text', 'larger-text', 'largest-text');

  // Increase text size
  if (textSizeState < 3) {
    textSizeState++;
  }

  if (textSizeState === 1) {
    document.body.classList.add ('large-text');
  } else if (textSizeState === 2) {
    document.body.classList.add ('larger-text');
  } else if (textSizeState === 3) {
    document.body.classList.add ('largest-text');
  }
});

textSizeDecrease.addEventListener ('click', function () {
  // Remove all text size classes
  document.body.classList.remove ('large-text', 'larger-text', 'largest-text');

  // Decrease text size
  if (textSizeState > 0) {
    textSizeState--;
  }

  if (textSizeState === 1) {
    document.body.classList.add ('large-text');
  } else if (textSizeState === 2) {
    document.body.classList.add ('larger-text');
  } else if (textSizeState === 3) {
    document.body.classList.add ('largest-text');
  }
});

// Navigation instructions
const navigationSteps = [
  {
    instruction: 'Begin walking straight ahead for 10 steps',
    arrow: '↑',
    distance: 10,
  },
  {instruction: 'Turn left and continue walking', arrow: '←', distance: 5},
  {instruction: 'Now turn right toward the main hall', arrow: '→', distance: 8},
  {
    instruction: 'Continue straight toward the platforms',
    arrow: '↑',
    distance: 12,
  },
  {instruction: 'Take the escalator up one level', arrow: '↗', distance: 5},
  {instruction: 'You have arrived at your platform', arrow: '◎', distance: 0},
];

let currentStep = 0;
let navigationActive = false;
let speechSynth = window.speechSynthesis;
let navigationTimeout = null;

// DOM elements
const navigationModalElement = document.getElementById ('navigationModal');
const closeModalBtn = document.getElementById ('closeModal');
const arrowDisplay = document.getElementById ('arrowDisplay');
const instructionText = document.getElementById ('instructionText');
const stepCounter = document.getElementById ('stepCounter');
const startBtn = document.getElementById ('startNavigation');
const repeatBtn = document.getElementById ('repeatAudio');

// Arrow mapping
const arrowMap = {
  '↑': "<i class='fas fa-arrow-up' style='color:#1e3c72; font-size: 5rem;'></i>",
  '←': "<i class='fas fa-arrow-left' style='color:#1e3c72; font-size: 5rem;'></i>",
  '→': "<i class='fas fa-arrow-right' style='color:#1e3c72; font-size: 5rem;'></i>",
  '↗': "<i class='fas fa-arrow-up-right' style='color:#1e3c72; font-size: 5rem;'></i>",
  '◎': "<i class='fas fa-check-circle' style='color:#28a745; font-size: 5rem;'></i>",
};

// Close modal
closeModalBtn.addEventListener ('click', function () {
  navigationModalElement.classList.remove ('active');
  stopNavigation ();
});

// Start navigation
startBtn.addEventListener ('click', function () {
  if (!navigationActive) {
    navigationActive = true;
    startBtn.disabled = true;
    repeatBtn.disabled = false;
    currentStep = 0;

    instructionText.innerHTML = 'Starting navigation...';
    speakInstruction ('Starting navigation to your platform.');

    clearTimeout (navigationTimeout);
    navigationTimeout = setTimeout (() => {
      executeStep (currentStep);
    }, 3000);
  }
});

// Stop navigation (when closing modal)
function stopNavigation () {
  navigationActive = false;
  startBtn.disabled = false;
  repeatBtn.disabled = true;
  speechSynth.cancel ();

  // Clear any pending timeouts
  clearTimeout (navigationTimeout);

  arrowDisplay.innerHTML =
    "<i class='fas fa-play-circle' style='font-size: 4rem; color: #1e3c72;'></i>";
  instructionText.innerHTML = 'Press Start to begin navigation guidance';
  stepCounter.innerHTML = 'Step 0 of 6';
}

// Repeat audio instruction
repeatBtn.addEventListener ('click', function () {
  if (navigationActive && currentStep < navigationSteps.length) {
    speakInstruction (navigationSteps[currentStep].instruction);
  }
});

// Execute a navigation step
function executeStep (step) {
  if (!navigationActive) return;

  if (step < navigationSteps.length) {
    const stepData = navigationSteps[step];

    // Update display
    arrowDisplay.innerHTML = arrowMap[stepData.arrow];
    instructionText.innerHTML = stepData.instruction;
    stepCounter.innerHTML = `Step ${step + 1} of ${navigationSteps.length}`;

    // Speak instruction
    speakInstruction (stepData.instruction);

    // Move to next step after a delay
    currentStep = step;
    clearTimeout (navigationTimeout);
    navigationTimeout = setTimeout (() => {
      if (navigationActive) {
        executeStep (step + 1);
      }
    }, stepData.distance * 1000); // Simulate time based on distance
  } else {
    // Navigation complete
    navigationActive = false;
    startBtn.disabled = false;
    repeatBtn.disabled = true;

    instructionText.innerHTML =
      'Navigation complete! You have arrived at your platform.';
    stepCounter.innerHTML = 'Journey complete';
    speakInstruction (
      'Navigation complete. You have arrived at your platform.'
    );
  }
}

function speakInstruction (text) {
  if (speechSynth.speaking) {
    speechSynth.cancel ();
  }

  const utterance = new SpeechSynthesisUtterance (text);
  utterance.rate = 0.9;
  utterance.pitch = 1.0;
  utterance.volume = 1.0;

  // Try to use a British English voice if available
  const voices = speechSynth.getVoices ();
  let britishVoice = null;

  if (!britishVoice) {
    for (let i = 0; i < voices.length; i++) {
      if (voices[i].lang.includes ('en-GB')) {
        britishVoice = voices[i];
        break;
      }
    }
  }

  if (britishVoice) {
    utterance.voice = britishVoice;
  }

  speechSynth.speak (utterance);
}

// Load voices when they become available
window.speechSynthesis.onvoiceschanged = function () {
  // Voices are now loaded
};

// Close modal when clicking outside
window.addEventListener ('click', function (event) {
  if (event.target === navigationModalElement) {
    navigationModalElement.classList.remove ('active');
    stopNavigation ();
  }
});

// Chat functionality
const microphone = document.getElementById ('microphone');
const chatContainer = document.getElementById ('chatContainer');
const chatMessages = document.getElementById ('chatMessages');
const chatInput = document.getElementById ('chatInput');
const sendMessageBtn = document.getElementById ('sendMessage');

// Toggle chat when microphone is clicked
microphone.addEventListener ('click', function () {
  chatContainer.classList.toggle ('active');

  if (chatContainer.classList.contains ('active')) {
    // Start voice recognition if the chat is opened
    startVoiceRecognition ();
  }
});

// Send message when button is clicked
sendMessageBtn.addEventListener ('click', function () {
  sendMessage ();
});

// Send message when Enter is pressed
chatInput.addEventListener ('keypress', function (e) {
  if (e.key === 'Enter') {
    sendMessage ();
  }
});

// Function to send message
function sendMessage () {
  const message = chatInput.value.trim ();
  if (message) {
    // Add user message to chat
    addMessage (message, 'user');

    // Clear input
    chatInput.value = '';

    // Show typing indicator
    showTypingIndicator ();

    // Send to AI
    setTimeout (() => {
      getAIResponse (message);
    }, 1000);
  }
}

// Add message to chat
function addMessage (text, sender) {
  const messageDiv = document.createElement ('div');
  messageDiv.classList.add ('message');
  messageDiv.classList.add (sender === 'user' ? 'user-message' : 'ai-message');
  messageDiv.textContent = text;
  chatMessages.appendChild (messageDiv);

  // Scroll to bottom
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Show typing indicator
function showTypingIndicator () {
  const typingDiv = document.createElement ('div');
  typingDiv.classList.add ('typing-indicator');
  typingDiv.id = 'typingIndicator';
  typingDiv.innerHTML = '<span></span><span></span><span></span>';
  chatMessages.appendChild (typingDiv);

  // Scroll to bottom
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Remove typing indicator
function removeTypingIndicator () {
  const typingIndicator = document.getElementById ('typingIndicator');
  if (typingIndicator) {
    typingIndicator.remove ();
  }
}

// Get AI response (using a mock for demo purposes)
function getAIResponse (message) {
  removeTypingIndicator ();

  // This is a mock response - in a real implementation, you would call an API
  const lowerMessage = message.toLowerCase ();
  let response = '';

  // Check for specific keywords related to the train station
  if (
    lowerMessage.includes ('train') ||
    lowerMessage.includes ('schedule') ||
    lowerMessage.includes ('time')
  ) {
    response =
      'The next train to Berlin departs at 12:40 from platform 1. The S7 to Potsdam Hbf leaves at 12:05 from platform 1.';
  } else if (
    lowerMessage.includes ('coffee') ||
    lowerMessage.includes ('shop') ||
    lowerMessage.includes ('food')
  ) {
    response =
      "The coffee shop is located on the main concourse, near platform 3. It's open from 6:00 AM to 10:00 PM.";
  } else if (
    lowerMessage.includes ('platform') ||
    lowerMessage.includes ('where is') ||
    lowerMessage.includes ('find')
  ) {
    response =
      'Platforms 1 and 2 are on the main level. Platform 3 is on the upper level, accessible by escalator or elevator.';
  } else if (
    lowerMessage.includes ('bathroom') ||
    lowerMessage.includes ('restroom') ||
    lowerMessage.includes ('toilet')
  ) {
    response =
      'Restrooms are located on both platforms. Accessible facilities are available near the main entrance.';
  } else if (
    lowerMessage.includes ('parking') ||
    lowerMessage.includes ('car') ||
    lowerMessage.includes ('where can i park')
  ) {
    response =
      'The station parking lot has 500 spaces available. The daily rate is €5. The parking entrance is on the north side of the station.';
  } else if (
    lowerMessage.includes ('hello') ||
    lowerMessage.includes ('hi') ||
    lowerMessage.includes ('hey')
  ) {
    response = 'Hello! How can I assist you with your journey today?';
  } else {
    response =
      "I'm here to help with information about the train station. You can ask me about train schedules, station facilities, directions, or amenities.";
  }

  // Add AI response to chat
  addMessage (response, 'ai');

  // Speak the response
  speakText (response);
}

// Voice recognition functionality
let recognition = null;

function startVoiceRecognition () {
  // Check if the browser supports the Web Speech API
  if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition ();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    // Change microphone style to indicate listening
    microphone.classList.add ('listening');

    recognition.start ();

    recognition.onresult = function (event) {
      const transcript = event.results[0][0].transcript;

      // Add user message to chat
      addMessage (transcript, 'user');

      // Show typing indicator
      showTypingIndicator ();

      // Get AI response
      setTimeout (() => {
        getAIResponse (transcript);
      }, 1000);
    };

    recognition.onerror = function (event) {
      console.error ('Speech recognition error', event.error);
      microphone.classList.remove ('listening');
      addMessage (
        "Sorry, I didn't catch that. Could you please type your question?",
        'ai'
      );
    };

    recognition.onend = function () {
      microphone.classList.remove ('listening');
    };
  } else {
    // Browser doesn't support speech recognition
    addMessage (
      "Your browser doesn't support voice recognition. Please type your question.",
      'ai'
    );
  }
}

// Text-to-speech functionality
function speakText (text) {
  if ('speechSynthesis' in window) {
    const utterance = new SpeechSynthesisUtterance (text);

    // Try to use a British English voice if available
    const voices = speechSynthesis.getVoices ();
    let britishVoice = null;

    for (let i = 0; i < voices.length; i++) {
      if (voices[i].lang.includes ('en-GB')) {
        britishVoice = voices[i];
        break;
      }
    }

    if (britishVoice) {
      utterance.voice = britishVoice;
    }

    utterance.rate = 0.8;
    utterance.pitch = 2.0;

    speechSynthesis.speak (utterance);
  }
}

// Load voices when they become available
window.speechSynthesis.onvoiceschanged = function () {
  // Voices are now loaded
};

emailjs.init ('rt76mxyAUNb8xJkSS');
// DOM elements
const commentInput = document.getElementById ('commentWithoutForm');
const commentError = document.getElementById ('commentErrorWithoutForm');
const successMessage = document.getElementById ('successMessage');
const submitButton = document.getElementById ('submitFeedback');

// Submit feedback function
function submitFeedback () {
  // Validate input
  if (!commentInput.value.trim ()) {
    commentError.textContent = 'Please enter your feedback before submitting';
    return;
  }

  // Clear any previous errors
  commentError.textContent = '';

  // Show loading state
  const originalText = submitButton.textContent;
  submitButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending...';
  submitButton.disabled = true;

  // Prepare email parameters
  const templateParams = {
    message: commentInput.value,
    from_name: 'AIM Feedback User',
    to_name: 'AIM Team',
    reply_to: 'user@example.com',
  };

  // Send email using EmailJS
  emailjs
    .send ('YOUR_SERVICE_ID', 'YOUR_TEMPLATE_ID', templateParams)
    .then (
      function (response) {
        console.log ('SUCCESS!', response.status, response.text);

        // Show success message
        successMessage.style.display = 'block';

        // Clear the form
        commentInput.value = '';

        // Hide success message after 5 seconds
        setTimeout (function () {
          successMessage.style.display = 'none';
        }, 5000);
      },
      function (error) {
        console.log ('FAILED...', error);
        commentError.textContent =
          'Failed to send feedback. Please try again later.';
      }
    )
    .finally (function () {
      // Reset button state
      submitButton.textContent = originalText;
      submitButton.disabled = false;
    });
}
// Add event listener to the submit button
submitButton.addEventListener('click', function(e) {
  e.preventDefault();
  submitFeedback();
});

