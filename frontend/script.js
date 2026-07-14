/** 
 * THREE.JS BACKGROUND INITIALIZATION
 */
function initThreeJSBackground() {
    const canvas = document.getElementById('bg-canvas');
    if (!canvas) return;

    const scene = new THREE.Scene();

    // Camera Setup
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 100;

    const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);

    // Generate a circular texture programmatically
    const createCircleTexture = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 32;
        canvas.height = 32;
        const ctx = canvas.getContext('2d');
        ctx.beginPath();
        ctx.arc(16, 16, 16, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        const texture = new THREE.CanvasTexture(canvas);
        return texture;
    };
    const circleTexture = createCircleTexture();

    // Layer 1: Deep Starfield (smaller stars, fewer count)
    const starGeometry = new THREE.BufferGeometry();
    const starMaterial = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 1,
        transparent: true,
        opacity: 0.7,
        map: circleTexture,
        alphaTest: 0.5
    });
    const starVertices = [];
    const originalStarVertices = [];
    for (let i = 0; i < 1500; i++) {
        const x = (Math.random() - 0.5) * 500;
        const y = (Math.random() - 0.5) * 500;
        const z = (Math.random() - 0.5) * 500;
        starVertices.push(x, y, z);
        originalStarVertices.push(x, y, z);
    }
    starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starVertices, 3));
    starGeometry.setAttribute('originalPosition', new THREE.Float32BufferAttribute(originalStarVertices, 3));
    const stars = new THREE.Points(starGeometry, starMaterial);
    scene.add(stars);

    // Layer 2: Moving Star Clusters (smaller, tinted)
    const clusterGeometry = new THREE.BufferGeometry();
    const clusterMaterial = new THREE.PointsMaterial({
        color: 0x8e44ad,
        size: 0.25,
        transparent: true,
        opacity: 0.5,
        map: circleTexture,
        alphaTest: 0.5
    });
    const clusterVertices = [];
    const origClusterVertices = [];
    for (let i = 0; i < 200; i++) {
        const x = (Math.random() - 0.5) * 500;
        const y = (Math.random() - 0.5) * 500;
        const z = (Math.random() - 0.5) * 500;
        clusterVertices.push(x, y, z);
        origClusterVertices.push(x, y, z);
    }
    clusterGeometry.setAttribute('position', new THREE.Float32BufferAttribute(clusterVertices, 3));
    clusterGeometry.setAttribute('originalPosition', new THREE.Float32BufferAttribute(origClusterVertices, 3));
    const starClusters = new THREE.Points(clusterGeometry, clusterMaterial);
    scene.add(starClusters);

    // Ambient lighting only (no planets or nebula)
    const ambientLight = new THREE.AmbientLight(0x404040, 1.5);
    scene.add(ambientLight);
    const blueLight = new THREE.PointLight(0x4a90e2, 2, 200);
    blueLight.position.set(-50, 0, 0);
    scene.add(blueLight);

    // Animation Loop
    let clock = new THREE.Clock();

    // Mouse Interaction Setup
    const mouse3D = new THREE.Vector3(9999, 9999, 0);
    const raycaster = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

    window.addEventListener('mousemove', (event) => {
        const mouseX = (event.clientX / window.innerWidth) * 2 - 1;
        const mouseY = -(event.clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera({ x: mouseX, y: mouseY }, camera);
        raycaster.ray.intersectPlane(plane, mouse3D);
    });

    // Scroll Parallax connection
    let scrollY = 0;
    window.addEventListener('scroll', () => {
        scrollY = window.scrollY;
    });

    function animate() {
        requestAnimationFrame(animate);
        const delta = clock.getDelta();

        // Slow drift
        stars.rotation.y -= 0.002;
        starClusters.rotation.y += 0.005;
        starClusters.rotation.x -= 0.001;

        // Interactive Star Repulsion
        const repelParticles = (pointCloud, maxRadius, pushStrength) => {
            const pos = pointCloud.geometry.attributes.position.array;
            const origPos = pointCloud.geometry.attributes.originalPosition.array;
            const lMouse = mouse3D.clone();
            pointCloud.worldToLocal(lMouse);

            for (let i = 0; i < pos.length; i += 3) {
                const ox = origPos[i], oy = origPos[i + 1];
                const dx = ox - lMouse.x, dy = oy - lMouse.y;
                const distSq = dx * dx + dy * dy;

                if (distSq < maxRadius * maxRadius && distSq > 0.1) {
                    const dist = Math.sqrt(distSq);
                    const force = (maxRadius - dist) / maxRadius;
                    pos[i] += ((ox + (dx / dist) * force * pushStrength) - pos[i]) * 0.15;
                    pos[i + 1] += ((oy + (dy / dist) * force * pushStrength) - pos[i + 1]) * 0.15;
                } else {
                    pos[i] += (ox - pos[i]) * 0.05;
                    pos[i + 1] += (oy - pos[i + 1]) * 0.05;
                }
            }
            pointCloud.geometry.attributes.position.needsUpdate = true;
        };
        repelParticles(stars, 40, 20);
        repelParticles(starClusters, 50, 25);

        // Parallax Effect based on scroll (using lerp for smoothing)
        const targetCamY = -(scrollY * 0.05);
        camera.position.y += (targetCamY - camera.position.y) * 0.05;

        renderer.render(scene, camera);
    }
    animate();

    // Resize handler
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
}

/**
 * APPLICATION LOGIC (API, UI)
 **/
const apiUrl = 'http://localhost:8080/apod';

const datePicker = document.getElementById('date-picker');
const exploreBtn = document.getElementById('explore-btn');
const loading = document.getElementById('loading');
const errorContainer = document.getElementById('error');
const errorTitle = document.getElementById('error-title');
const errorMessage = document.getElementById('error-message');
const contentContainer = document.getElementById('content');

const apodImage = document.getElementById('apod-image');
const apodVideo = document.getElementById('apod-video');
const apodTitle = document.getElementById('apod-title');
const apodDate = document.getElementById('apod-date');
const apodCopyright = document.getElementById('apod-copyright');
const apodDescription = document.getElementById('apod-description');

// Initial Setup
const today = new Date().toISOString().split('T')[0];
datePicker.value = ''; // Ensure no date is shown initially

document.addEventListener('DOMContentLoaded', () => {
    initThreeJSBackground();

    // Initialize Modern Date Picker (Flatpickr)
    const fp = flatpickr("#date-picker", {
        dateFormat: "Y-m-d",
        maxDate: today,
        minDate: "1995-06-16",
        disableMobile: "true",
        allowInput: true,
        clickOpens: false
    });

    document.getElementById('calendar-icon-btn').addEventListener('click', () => {
        fp.open();
    });
});

exploreBtn.addEventListener('click', () => {
    const selectedDate = datePicker.value;
    if (selectedDate) {
        // NASA APOD started on June 16, 1995
        const apodStartDate = new Date('1995-06-16');
        const selectedDateObj = new Date(selectedDate);

        if (selectedDateObj < apodStartDate) {
            showError("NASA APOD started from 16-06-1995. Please enter a date after 15-06-1995.");
            return;
        }
        fetchApodData(selectedDate);
    }
});

async function fetchApodData(date) {
    showLoading();
    stopTTS(); // full stop

    try {
        const response = await fetch(`${apiUrl}?date=${date}`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Failed to fetch data from the universe.');
        }

        displayData(data);
    } catch (err) {
        showError(err.message);
    }
}

let sentencesArray = []; // Store parsed sentences
let rawExplanation = "";

function displayData(data) {
    hideLoading();

    apodTitle.textContent = data.title;
    apodDate.textContent = data.date;

    if (data.copyright) {
        apodCopyright.textContent = `© ${data.copyright}`;
        apodCopyright.classList.remove('hidden');
    } else {
        apodCopyright.classList.add('hidden');
    }

    rawExplanation = data.explanation;
    // Prepare sentences for highlighting
    // Regex splits by . ! ? while keeping the punctuation, but simplified we can just use match
    const parts = rawExplanation.match(/[^\.!\?]+[\.!\?]+/g) || [rawExplanation];
    sentencesArray = parts.map(p => p.trim());

    // Generate injectible HTML
    apodDescription.innerHTML = sentencesArray.map((sentence, idx) =>
        `<span class="sentence" id="sent-${idx}">${sentence}</span>`
    ).join(' ');

    // Handle Media Type (Image or Video)
    if (data.media_type === 'video') {
        apodImage.classList.add('hidden');
        apodImage.src = '';
        apodVideo.classList.remove('hidden');
        apodVideo.src = data.url;
    } else {
        apodVideo.classList.add('hidden');
        apodVideo.src = '';
        apodImage.classList.remove('hidden');
        apodImage.src = data.url || data.hdurl;
    }

    contentContainer.classList.remove('hidden');

    // Hide AI hologram if open
    document.getElementById('ai-hologram-container').classList.add('hidden');
    resetTTSButtons();
}

function showLoading() {
    loading.classList.remove('hidden');
    errorContainer.classList.add('hidden');
    contentContainer.classList.add('hidden');
    const initialState = document.getElementById('initial-state');
    if (initialState) initialState.classList.add('hidden');
}

function hideLoading() { loading.classList.add('hidden'); }
function showError(msg) {
    hideLoading();
    errorContainer.classList.remove('hidden');
    errorMessage.textContent = msg;
}

/**
 * MODAL LOGIC
 */
const modal = document.getElementById('image-modal');
const modalImage = document.getElementById('modal-image');
const captionText = document.getElementById('caption');
const closeModalBtn = document.getElementById('close-modal');

apodImage.addEventListener('click', () => {
    modal.classList.remove('hidden');
    modalImage.src = apodImage.src;
    captionText.innerHTML = apodTitle.textContent;
});

const closeModal = () => {
    modal.classList.add('hidden');
};

closeModalBtn.addEventListener('click', closeModal);
modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
        closeModal();
    }
});

/**
 * ADVANCED TTS & WAVEFORM & AI AVATAR
 */
let synthesis = window.speechSynthesis;
let currentSentenceIndex = 0;
let isSpeaking = false;
let isPaused = false;
let animationReqId;

const btnPlay = document.getElementById('tts-play-btn');
const btnPause = document.getElementById('tts-pause-btn');
const btnResume = document.getElementById('tts-resume-btn');
const btnStop = document.getElementById('tts-stop-btn');
const waveformCanvas = document.getElementById('waveform-canvas');
const wfCtx = waveformCanvas.getContext('2d');

const aiExplainBtn = document.getElementById('ai-explain-btn');
const aiHologramContainer = document.getElementById('ai-hologram-container');
const aiCanvas = document.getElementById('ai-avatar');
const aiCtx = aiCanvas.getContext('2d');

function updateActiveSentence(idx) {
    document.querySelectorAll('.sentence').forEach(el => el.classList.remove('active-sentence'));
    const el = document.getElementById(`sent-${idx}`);
    if (el) {
        el.classList.add('active-sentence');
    }
}

// Gets a deep male voice (Preferred)
function getMaleVoice() {
    const voices = synthesis.getVoices();
    // Try to find a male voice, Google UK English Male, etc.
    return voices.find(v => (v.name.toLowerCase().includes('male') || v.name.toLowerCase().includes('david') || v.name.toLowerCase().includes('guy')))
        || voices.find(v => v.lang.startsWith('en'))
        || voices[0];
}

function speakNextSentence() {
    if (currentSentenceIndex >= sentencesArray.length) {
        stopTTS();
        return;
    }

    isSpeaking = true;
    updateActiveSentence(currentSentenceIndex);

    const text = sentencesArray[currentSentenceIndex];
    const utterance = new SpeechSynthesisUtterance(text);

    utterance.voice = getMaleVoice();
    utterance.rate = 0.9;
    utterance.pitch = 0.8; // Lower pitch for deep AI voice

    utterance.onend = () => {
        if (!isPaused) {
            currentSentenceIndex++;
            speakNextSentence();
        }
    };

    utterance.onerror = () => {
        console.error("Speech error");
    };

    synthesis.speak(utterance);
    startVisualizers(); // Start animations
}

function startVisualizers() {
    if (!animationReqId) {
        drawVisualizers();
    }
}

function stopVisualizers() {
    if (animationReqId) {
        cancelAnimationFrame(animationReqId);
        animationReqId = null;
    }
    // Clear Waveform
    wfCtx.clearRect(0, 0, waveformCanvas.width, waveformCanvas.height);
}

// Simulates a waveform and AI Avatar talking
function drawVisualizers() {
    animationReqId = requestAnimationFrame(drawVisualizers);

    // 1. Waveform drawing
    wfCtx.clearRect(0, 0, waveformCanvas.width, waveformCanvas.height);
    if (!isPaused && isSpeaking) {
        wfCtx.beginPath();
        wfCtx.moveTo(0, 15);
        for (let i = 0; i <= waveformCanvas.width; i += 5) {
            let height = (Math.random() * 10) + 5;
            let offset = (i % 2 === 0) ? -height : height;
            wfCtx.lineTo(i, 15 + offset);
        }
        wfCtx.strokeStyle = '#4a90e2';
        wfCtx.lineWidth = 2;
        wfCtx.stroke();
    } else {
        // Flat line
        wfCtx.beginPath();
        wfCtx.moveTo(0, 15);
        wfCtx.lineTo(waveformCanvas.width, 15);
        wfCtx.strokeStyle = '#4a90e2';
        wfCtx.lineWidth = 2;
        wfCtx.stroke();
    }

    // 2. AI Avatar Drawing (Simulated Face / Pulse)
    aiCtx.clearRect(0, 0, aiCanvas.width, aiCanvas.height);
    const centerX = aiCanvas.width / 2;
    const centerY = aiCanvas.height / 2;

    // Head logic
    aiCtx.beginPath();
    aiCtx.arc(centerX, centerY, 50, 0, Math.PI * 2);
    aiCtx.fillStyle = 'rgba(10, 20, 40, 0.8)';
    aiCtx.fill();
    aiCtx.strokeStyle = '#4a90e2';
    aiCtx.lineWidth = 2;
    aiCtx.stroke();

    // Eyes
    aiCtx.beginPath(); aiCtx.arc(centerX - 20, centerY - 15, 5, 0, Math.PI * 2); aiCtx.fillStyle = '#00f3ff'; aiCtx.fill();
    aiCtx.beginPath(); aiCtx.arc(centerX + 20, centerY - 15, 5, 0, Math.PI * 2); aiCtx.fillStyle = '#00f3ff'; aiCtx.fill();

    // Mouth Animation
    let mouthHeight = 5;
    if (isSpeaking && !isPaused) {
        mouthHeight = Math.random() * 20 + 5; // lipsync simulation
    }
    aiCtx.beginPath();
    aiCtx.ellipse(centerX, centerY + 20, 15, mouthHeight, 0, 0, Math.PI * 2);
    aiCtx.fillStyle = '#00f3ff';
    aiCtx.fill();
}

/**
 * CONTROLS EVENTS
 */

btnPlay.addEventListener('click', () => {
    synthesis.cancel(); // clear queue
    currentSentenceIndex = 0;
    isPaused = false;

    btnPlay.classList.add('hidden');
    btnPause.classList.remove('hidden');
    btnStop.classList.remove('hidden');

    speakNextSentence();
});

btnPause.addEventListener('click', () => {
    synthesis.pause();
    isPaused = true;

    btnPause.classList.add('hidden');
    btnResume.classList.remove('hidden');
});

btnResume.addEventListener('click', () => {
    synthesis.resume();
    isPaused = false;

    btnResume.classList.add('hidden');
    btnPause.classList.remove('hidden');
});

btnStop.addEventListener('click', () => {
    stopTTS();
});

function stopTTS() {
    synthesis.cancel();
    isSpeaking = false;
    isPaused = false;
    currentSentenceIndex = 0;

    document.querySelectorAll('.sentence').forEach(el => el.classList.remove('active-sentence'));
    resetTTSButtons();
    stopVisualizers();
}

function resetTTSButtons() {
    btnPlay.classList.remove('hidden');
    btnPause.classList.add('hidden');
    btnResume.classList.add('hidden');
    btnStop.classList.add('hidden');
}

aiExplainBtn.addEventListener('click', () => {
    // Show AI Container
    aiHologramContainer.classList.remove('hidden');

    // Start "summarized" speech (we'll just read from index 0)
    btnPlay.click();
});

// Load voices async
if (speechSynthesis.onvoiceschanged !== undefined) {
    speechSynthesis.onvoiceschanged = () => { };
}
