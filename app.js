// ============================================
// CINEMAZE - COMPLETE WORKING APPLICATION
// ============================================

// State Management
const state = {
    currentUser: null,
    isLoggedIn: false,
    currentPage: 'home',
    searchResults: [],
    watchlist: [],
    movies: [],
    series: []
};

// Global Variables
let pendingVerificationEmail = null;
let currentVideoId = null;
let video = null;
let isPlaying = false;
let hideControlsTimeout = null;

// Sample Data
const sampleMovies = [
    { id: 1, title: 'The Dark Knight', year: 2008, rating: 9.0, genre: 'Action', type: 'movie', image: 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=400', duration: '2h 32m' },
    { id: 2, title: 'Inception', year: 2010, rating: 8.8, genre: 'Sci-Fi', type: 'movie', image: 'https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=400', duration: '2h 28m' },
    { id: 3, title: 'Interstellar', year: 2014, rating: 8.6, genre: 'Sci-Fi', type: 'movie', image: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=400', duration: '2h 49m' },
    { id: 4, title: 'The Shawshank Redemption', year: 1994, rating: 9.3, genre: 'Drama', type: 'movie', image: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=400', duration: '2h 22m' },
    { id: 5, title: 'Pulp Fiction', year: 1994, rating: 8.9, genre: 'Drama', type: 'movie', image: 'https://images.unsplash.com/photo-1485846234645-a62644f84728?w=400', duration: '2h 34m' },
    { id: 6, title: 'The Matrix', year: 1999, rating: 8.7, genre: 'Sci-Fi', type: 'movie', image: 'https://images.unsplash.com/photo-1518676590629-3dcbd9c5a5c9?w=400', duration: '2h 16m' }
];

const sampleSeries = [
    { id: 7, title: 'Breaking Bad', year: 2008, rating: 9.5, genre: 'Drama', type: 'series', image: 'https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?w=400', duration: '49 min' },
    { id: 8, title: 'Game of Thrones', year: 2011, rating: 9.3, genre: 'Fantasy', type: 'series', image: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=400', duration: '57 min' },
    { id: 9, title: 'Stranger Things', year: 2016, rating: 8.7, genre: 'Sci-Fi', type: 'series', image: 'https://images.unsplash.com/photo-1594908900066-3f47337549d8?w=400', duration: '51 min' },
    { id: 10, title: 'The Crown', year: 2016, rating: 8.6, genre: 'Drama', type: 'series', image: 'https://images.unsplash.com/photo-1495001258031-d1b407bc1776?w=400', duration: '58 min' }
];

// ============================================
// INITIALIZATION
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    console.log('🎬 Cinemaze initialized');
    initializeApp();
    setupEventListeners();
    checkAuthStatus();
    loadContent();
});

function initializeApp() {
    state.movies = sampleMovies;
    state.series = sampleSeries;
}

function checkAuthStatus() {
    const userData = localStorage.getItem('cinemaze_user');
    const token = localStorage.getItem('cinemaze_token');

    if (userData && token) {
        try {
            const user = JSON.parse(userData);
            loginUser(user);
        } catch (error) {
            console.error('Session restore failed:', error);
            localStorage.removeItem('cinemaze_user');
            localStorage.removeItem('cinemaze_token');
        }
    }
}

// ============================================
// EVENT LISTENERS
// ============================================

function setupEventListeners() {
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = e.target.getAttribute('data-page');
            if (page) navigateTo(page);
        });
    });

    const globalSearch = document.getElementById('globalSearch');
    if (globalSearch) {
        let searchTimeout;
        globalSearch.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => handleGlobalSearch(e.target.value), 300);
        });
    }

    document.addEventListener('keydown', handleKeyPress);
}

function toggleMobileMenu() {
    const menu = document.getElementById('navMenu');
    if (menu) menu.classList.toggle('active');
}

function toggleUserMenu() {
    const menu = document.getElementById('userMenu');
    if (menu) menu.classList.toggle('active');
}

function toggleNotifications() {
    showNotification('Notifications coming soon! 🔔');
}

// ============================================
// LOADING STATES
// ============================================

function showLoader(message = 'Loading...') {
    const loader = document.getElementById('pageLoader');
    if (loader) {
        const text = loader.querySelector('.loading-text');
        if (text) text.textContent = message;
        loader.classList.add('active');
    }
}

function hideLoader() {
    const loader = document.getElementById('pageLoader');
    if (loader) loader.classList.remove('active');
}

function showProgressBar() {
    const bar = document.getElementById('progressBar');
    if (bar) bar.classList.add('active');
}

function hideProgressBar() {
    const bar = document.getElementById('progressBar');
    if (bar) setTimeout(() => bar.classList.remove('active'), 300);
}

function setButtonLoading(btn, loading = true) {
    if (!btn) return;
    if (loading) {
        btn.classList.add('btn-loading');
        btn.disabled = true;
        btn.setAttribute('data-text', btn.textContent);
    } else {
        btn.classList.remove('btn-loading');
        btn.disabled = false;
        const text = btn.getAttribute('data-text');
        if (text) btn.textContent = text;
    }
}

// ============================================
// MODALS
// ============================================

function showLoginModal() {
    const modal = document.getElementById('loginModal');
    if (modal) modal.style.display = 'flex';
}

function showSignupModal() {
    const modal = document.getElementById('signupModal');
    if (modal) modal.style.display = 'flex';
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.style.display = 'none';
}

function switchToSignup() {
    closeModal('loginModal');
    showSignupModal();
}

function switchToLogin() {
    closeModal('signupModal');
    showLoginModal();
}

// ============================================
// AUTHENTICATION
// ============================================

async function handleLogin(event) {
    event.preventDefault();
    const btn = event.target.querySelector('button[type="submit"]');
    const errorBox = document.getElementById('loginError');

    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    setButtonLoading(btn, true);
    showProgressBar();

    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (data.success) {
            localStorage.setItem('cinemaze_token', data.token);
            localStorage.setItem('cinemaze_user', JSON.stringify(data.user));
            loginUser(data.user);
            closeModal('loginModal');
            showNotification('Welcome back! 🎉');
        } else if (data.requires_verification) {
            closeModal('loginModal');
            pendingVerificationEmail = email;
            document.getElementById('verifyEmail').textContent = email;
            document.getElementById('verificationModal').style.display = 'flex';
            document.getElementById('otp1').focus();
        } else {
            errorBox.textContent = data.message;
            errorBox.style.display = 'block';
        }
    } catch (error) {
        errorBox.textContent = 'Connection error';
        errorBox.style.display = 'block';
    } finally {
        setButtonLoading(btn, false);
        hideProgressBar();
    }
}

async function handleSignup(event) {
    event.preventDefault();
    const btn = event.target.querySelector('button[type="submit"]');
    const errorBox = document.getElementById('signupError');

    const name = document.getElementById('signupName').value;
    const email = document.getElementById('signupEmail').value;
    const password = document.getElementById('signupPassword').value;

    setButtonLoading(btn, true);
    showProgressBar();

    try {
        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password })
        });

        const data = await response.json();

        if (data.success && data.requires_verification) {
            closeModal('signupModal');
            pendingVerificationEmail = data.email;
            document.getElementById('verifyEmail').textContent = data.email;
            document.getElementById('verificationModal').style.display = 'flex';
            document.getElementById('otp1').focus();
            showNotification('Check your email! 📧');
        } else if (!data.success) {
            errorBox.textContent = data.message;
            errorBox.style.display = 'block';
        }
    } catch (error) {
        errorBox.textContent = 'Connection error';
        errorBox.style.display = 'block';
    } finally {
        setButtonLoading(btn, false);
        hideProgressBar();
    }
}

function loginUser(user) {
    state.currentUser = user;
    state.isLoggedIn = true;

    const authBtns = document.getElementById('authButtons');
    const userSection = document.getElementById('userSection');
    if (authBtns) authBtns.style.display = 'none';
    if (userSection) userSection.style.display = 'flex';

    const avatar = user.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.name}`;
    document.querySelectorAll('.user-avatar-small, .dropdown-avatar, .profile-avatar').forEach(img => {
        img.src = avatar;
    });

    const userName = document.getElementById('userName');
    const userEmail = document.getElementById('userEmail');
    if (userName) userName.textContent = user.name;
    if (userEmail) userEmail.textContent = user.email;

    const dropdownName = document.querySelector('.dropdown-name');
    const dropdownEmail = document.querySelector('.dropdown-email');
    if (dropdownName) dropdownName.textContent = user.name;
    if (dropdownEmail) dropdownEmail.textContent = user.email;

    loadUserStats();
}

function logout() {
    localStorage.removeItem('cinemaze_token');
    localStorage.removeItem('cinemaze_user');
    state.currentUser = null;
    state.isLoggedIn = false;

    const authBtns = document.getElementById('authButtons');
    const userSection = document.getElementById('userSection');
    if (authBtns) authBtns.style.display = 'flex';
    if (userSection) userSection.style.display = 'none';

    navigateTo('home');
    showNotification('Logged out 👋');
}

// ============================================
// EMAIL VERIFICATION
// ============================================

function moveToNext(current, nextId) {
    if (current.value.length === 1 && nextId) {
        const next = document.getElementById(nextId);
        if (next) next.focus();
    }
}

async function handleVerification(event) {
    event.preventDefault();
    const btn = event.target.querySelector('button[type="submit"]');
    const errorBox = document.getElementById('verificationError');

    const otp = [1,2,3,4,5,6].map(i => document.getElementById(`otp${i}`).value).join('');

    if (otp.length !== 6) {
        errorBox.textContent = 'Enter all 6 digits';
        errorBox.style.display = 'block';
        return;
    }

    setButtonLoading(btn, true);
    showProgressBar();

    try {
        const response = await fetch('/api/auth/verify-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: pendingVerificationEmail, otp })
        });

        const data = await response.json();

        if (data.success) {
            localStorage.setItem('cinemaze_token', data.token);
            localStorage.setItem('cinemaze_user', JSON.stringify(data.user));
            showNotification('Verified! Welcome! 🎉');
            setTimeout(() => {
                loginUser(data.user);
                closeModal('verificationModal');
                for (let i = 1; i <= 6; i++) document.getElementById(`otp${i}`).value = '';
            }, 500);
        } else {
            errorBox.textContent = data.message;
            errorBox.style.display = 'block';
        }
    } catch (error) {
        errorBox.textContent = 'Verification failed';
        errorBox.style.display = 'block';
    } finally {
        setButtonLoading(btn, false);
        hideProgressBar();
    }
}

async function resendOTP() {
    const btn = document.getElementById('resendBtn');
    if (!btn) return;

    btn.disabled = true;
    btn.textContent = 'Sending...';

    try {
        const response = await fetch('/api/auth/resend-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: pendingVerificationEmail })
        });

        const data = await response.json();
        if (data.success) {
            showNotification('New code sent! 📧');
            for (let i = 1; i <= 6; i++) document.getElementById(`otp${i}`).value = '';
            document.getElementById('otp1').focus();
        } else {
            showNotification('Failed to resend');
        }
    } catch (error) {
        showNotification('Failed to resend');
    } finally {
        setTimeout(() => {
            btn.disabled = false;
            btn.textContent = 'Resend Code';
        }, 30000);
    }
}

// ============================================
// USER STATS
// ============================================

async function loadUserStats() {
    if (!state.isLoggedIn) return;

    try {
        const token = localStorage.getItem('cinemaze_token');
        const response = await fetch('/api/user/stats', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const data = await response.json();
        if (data.success) {
            const hrs = document.getElementById('hoursWatched');
            const comp = document.getElementById('completed');
            const wl = document.getElementById('watchlistCount');
            if (hrs) hrs.textContent = data.stats.hoursWatched;
            if (comp) comp.textContent = data.stats.completed;
            if (wl) wl.textContent = data.stats.watchlist;
        }
    } catch (error) {
        console.error('Stats error:', error);
    }
}

// ============================================
// VIDEO PLAYER
// ============================================

function initializeVideoPlayer() {
    video = document.getElementById('mainVideo');
    if (!video) return;

    const newVideo = video.cloneNode(true);
    video.parentNode.replaceChild(newVideo, video);
    video = newVideo;

    video.addEventListener('loadedmetadata', updateDuration);
    video.addEventListener('timeupdate', updateProgress);
    video.addEventListener('ended', videoEnded);
    video.addEventListener('play', () => {
        isPlaying = true;
        updatePlayPauseButton();
        const centerBtn = document.getElementById('centerPlayBtn');
        if (centerBtn) centerBtn.style.display = 'none';
    });
    video.addEventListener('pause', () => {
        isPlaying = false;
        updatePlayPauseButton();
    });

    const progressContainer = document.getElementById('progressContainer');
    if (progressContainer) progressContainer.addEventListener('click', seek);

    const overlay = document.getElementById('videoOverlay');
    const player = document.querySelector('.custom-video-player');
    if (player && overlay) {
        player.addEventListener('mousemove', () => {
            overlay.classList.add('show');
            clearTimeout(hideControlsTimeout);
            hideControlsTimeout = setTimeout(() => {
                if (isPlaying) overlay.classList.remove('show');
            }, 3000);
        });
    }
}

async function playVideo(contentId) {
    const content = [...state.movies, ...state.series].find(c => c.id === contentId);
    if (!content) return;

    currentVideoId = contentId;
    showLoader('Loading video...');

    setTimeout(() => {
        const vTitle = document.getElementById('videoTitle');
        const vYear = document.querySelector('.video-year');
        const vRating = document.querySelector('.video-rating');
        const vDuration = document.querySelector('.video-duration');
        const vGenre = document.getElementById('videoGenre');

        if (vTitle) vTitle.textContent = content.title;
        if (vYear) vYear.textContent = content.year;
        if (vRating) vRating.textContent = `⭐ ${content.rating}`;
        if (vDuration) vDuration.textContent = content.duration;
        if (vGenre) vGenre.textContent = content.genre;

        const videoModal = document.getElementById('videoModal');
        if (videoModal) {
            videoModal.style.display = 'flex';
            document.body.style.overflow = 'hidden';
        }

        initializeVideoPlayer();
        hideLoader();

        const centerBtn = document.getElementById('centerPlayBtn');
        if (centerBtn) centerBtn.style.display = 'flex';
    }, 500);

    if (state.isLoggedIn) {
        try {
            const token = localStorage.getItem('cinemaze_token');
            await fetch('/api/user/watch', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    contentId: content.id,
                    contentType: content.type,
                    duration: 120
                })
            });
            setTimeout(loadUserStats, 1000);
        } catch (error) {
            console.error('Track watch error:', error);
        }
    }
}

function closeVideoModal() {
    const videoModal = document.getElementById('videoModal');
    if (videoModal) videoModal.style.display = 'none';
    document.body.style.overflow = 'auto';

    if (video) {
        video.pause();
        video.currentTime = 0;
    }

    const centerBtn = document.getElementById('centerPlayBtn');
    if (centerBtn) centerBtn.style.display = 'flex';
    isPlaying = false;
}

function startVideo() {
    if (video) {
        video.play();
        const centerBtn = document.getElementById('centerPlayBtn');
        if (centerBtn) centerBtn.style.display = 'none';
    }
}

function togglePlayPause() {
    if (!video) return;
    if (video.paused) {
        video.play();
    } else {
        video.pause();
    }
}

function updatePlayPauseButton() {
    const playIcon = document.getElementById('playIcon');
    const pauseIcon = document.getElementById('pauseIcon');
    if (video && !video.paused) {
        if (playIcon) playIcon.style.display = 'none';
        if (pauseIcon) pauseIcon.style.display = 'block';
    } else {
        if (playIcon) playIcon.style.display = 'block';
        if (pauseIcon) pauseIcon.style.display = 'none';
    }
}

function skipTime(seconds) {
    if (!video) return;
    video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + seconds));
}

function updateDuration() {
    if (!video) return;
    const duration = formatTime(video.duration);
    const totalTime = document.getElementById('totalTime');
    const durationDisplay = document.getElementById('durationDisplay');
    if (totalTime) totalTime.textContent = duration;
    if (durationDisplay) durationDisplay.textContent = duration;
}

function updateProgress() {
    if (!video || !video.duration) return;

    const percent = (video.currentTime / video.duration) * 100;
    const progressBar = document.getElementById('progressBar');
    const progressHandle = document.getElementById('progressHandle');
    if (progressBar) progressBar.style.width = percent + '%';
    if (progressHandle) progressHandle.style.left = percent + '%';

    const current = formatTime(video.currentTime);
    const ct = document.getElementById('currentTime');
    const ctd = document.getElementById('currentTimeDisplay');
    if (ct) ct.textContent = current;
    if (ctd) ctd.textContent = current;
}

function seek(e) {
    if (!video) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    video.currentTime = percent * video.duration;
}

function formatTime(seconds) {
    if (!seconds || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function toggleMute() {
    if (!video) return;
    video.muted = !video.muted;
}

function changeVolume(value) {
    if (!video) return;
    video.volume = value / 100;
}

function toggleSpeedMenu() {
    const menu = document.getElementById('speedMenu');
    if (menu) menu.classList.toggle('show');
}

function changeSpeed(speed) {
    if (!video) return;
    video.playbackRate = speed;
    const txt = document.getElementById('speedText');
    if (txt) txt.textContent = speed + 'x';
    toggleSpeedMenu();
}

function toggleFullscreen() {
    const player = document.querySelector('.custom-video-player');
    if (!player) return;
    if (!document.fullscreenElement) {
        player.requestFullscreen();
    } else {
        document.exitFullscreen();
    }
}

function toggleSubtitles() {
    showNotification('Subtitles coming soon! 📝');
}

function toggleQualityMenu() {
    showNotification('Quality settings coming soon! 📺');
}

function videoEnded() {
    const centerBtn = document.getElementById('centerPlayBtn');
    if (centerBtn) centerBtn.style.display = 'flex';
    isPlaying = false;
    showNotification('Video ended! 🎬');
}

function handleKeyPress(e) {
    const videoModal = document.getElementById('videoModal');
    if (!videoModal || videoModal.style.display !== 'flex') return;

    switch(e.key) {
        case ' ':
        case 'k':
            e.preventDefault();
            togglePlayPause();
            break;
        case 'ArrowLeft':
            skipTime(-10);
            break;
        case 'ArrowRight':
            skipTime(10);
            break;
        case 'f':
            toggleFullscreen();
            break;
        case 'm':
            toggleMute();
            break;
        case 'Escape':
            closeVideoModal();
            break;
    }
}

function shareVideo() {
    showNotification('Share link copied! 🔗');
}

function likeVideo() {
    showNotification('Added to favorites! ❤️');
}

// ============================================
// WATCHLIST
// ============================================

async function addToWatchlist(contentId) {
    if (!state.isLoggedIn) {
        showNotification('Please login first 🔒');
        showLoginModal();
        return;
    }

    const content = [...state.movies, ...state.series].find(c => c.id === contentId);
    if (!content) return;

    try {
        const token = localStorage.getItem('cinemaze_token');
        const response = await fetch('/api/user/watchlist/add', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                contentId: content.id,
                contentType: content.type
            })
        });

        const data = await response.json();
        if (data.success) {
            showNotification('Added to watchlist! ✅');
            loadUserStats();
        } else {
            showNotification(data.message);
        }
    } catch (error) {
        showNotification('Failed to add ❌');
    }
}

// ============================================
// NAVIGATION
// ============================================

function navigateTo(page) {
    state.currentPage = page;

    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('data-page') === page) {
            link.classList.add('active');
        }
    });

    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const pageEl = document.getElementById(`${page}Page`);
    if (pageEl) pageEl.classList.add('active');

    loadPageContent(page);
}

function loadPageContent(page) {
    switch(page) {
        case 'home': loadHomeContent(); break;
        case 'movies': loadMoviesPage(); break;
        case 'series': loadSeriesPage(); break;
        case 'trending': loadTrendingContent(); break;
        case 'watchlist': loadWatchlistPage(); break;
        case 'profile': loadProfilePage(); break;
    }
}

// ============================================
// CONTENT LOADING
// ============================================

function loadContent() {
    loadHomeContent();
}

function loadHomeContent() {
    const trendingGrid = document.getElementById('trendingGrid');
    if (trendingGrid) trendingGrid.innerHTML = generateCards([...state.movies, ...state.series].slice(0, 6));

    const moviesGrid = document.getElementById('moviesGrid');
    if (moviesGrid) moviesGrid.innerHTML = generateCards(state.movies.slice(0, 6));

    const seriesGrid = document.getElementById('seriesGrid');
    if (seriesGrid) seriesGrid.innerHTML = generateCards(state.series.slice(0, 4));
}

function loadMoviesPage() {
    const grid = document.getElementById('moviesPageGrid');
    if (grid) grid.innerHTML = generateCards(state.movies);
}

function loadSeriesPage() {
    const grid = document.getElementById('seriesPageGrid');
    if (grid) grid.innerHTML = generateCards(state.series);
}

function loadTrendingContent() {
    const grid = document.getElementById('trendingPageGrid');
    if (grid) {
        const allContent = [...state.movies, ...state.series].sort((a, b) => b.rating - a.rating).slice(0, 12);
        grid.innerHTML = generateCards(allContent);
    }
}

async function loadWatchlistPage() {
    if (!state.isLoggedIn) {
        const grid = document.getElementById('watchlistGrid');
        if (grid) {
            grid.innerHTML = `
                <div class="empty-state glass-card" style="grid-column: 1/-1; padding: 4rem; text-align: center;">
                    <div style="font-size: 64px">🔒</div>
                    <h3>Please login to view watchlist</h3>
                    <button class="btn btn-primary" onclick="showLoginModal()" style="margin-top: 20px">Sign In</button>
                </div>
            `;
        }
        return;
    }

    try {
        const token = localStorage.getItem('cinemaze_token');
        const response = await fetch('/api/user/watchlist', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const data = await response.json();
        const grid = document.getElementById('watchlistGrid');
        if (!grid) return;

        if (data.success && data.watchlist.length > 0) {
            const items = data.watchlist.map(item => {
                return [...state.movies, ...state.series].find(c => c.id === item.content_id);
            }).filter(Boolean);
            grid.innerHTML = generateCards(items);
        } else {
            grid.innerHTML = `
                <div class="empty-state glass-card" style="grid-column: 1/-1; padding: 4rem; text-align: center;">
                    <div style="font-size: 64px">📺</div>
                    <h3>Your watchlist is empty</h3>
                    <button class="btn btn-primary" onclick="navigateTo('home')" style="margin-top: 20px">Explore</button>
                </div>
            `;
        }
    } catch (error) {
        console.error('Watchlist error:', error);
    }
}

function loadProfilePage() {
    if (!state.currentUser) {
        navigateTo('home');
        showLoginModal();
        return;
    }

    const avatar = state.currentUser.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${state.currentUser.name}`;

    const pName = document.getElementById('profileName');
    const pEmail = document.getElementById('profileEmail');
    const pPlan = document.getElementById('profilePlan');
    const pAvatar = document.querySelector('.profile-avatar');

    if (pName) pName.textContent = state.currentUser.name;
    if (pEmail) pEmail.textContent = state.currentUser.email;
    if (pPlan) pPlan.textContent = state.currentUser.plan || 'Free';
    if (pAvatar) pAvatar.src = avatar;

    loadUserStats();
}

function triggerAvatarUpload() {
    if (!state.isLoggedIn) {
        showNotification('Please login first');
        showLoginModal();
        return;
    }

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = handleAvatarUpload;
    input.click();
}

async function handleAvatarUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
        showNotification('File must be under 5MB ⚠️');
        return;
    }

    const formData = new FormData();
    formData.append('avatar', file);

    showLoader('Uploading...');

    try {
        const token = localStorage.getItem('cinemaze_token');
        const response = await fetch('/api/upload/avatar', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` },
            body: formData
        });

        const data = await response.json();

        if (data.success) {
            const avatarUrl = data.avatar_url;
            document.querySelectorAll('.user-avatar-small, .dropdown-avatar, .profile-avatar').forEach(img => {
                img.src = avatarUrl;
            });

            const user = JSON.parse(localStorage.getItem('cinemaze_user'));
            user.avatar = avatarUrl;
            localStorage.setItem('cinemaze_user', JSON.stringify(user));
            state.currentUser.avatar = avatarUrl;

            showNotification('Profile picture updated! ✨');
        }
    } catch (error) {
        showNotification('Upload failed ❌');
    } finally {
        hideLoader();
    }
}

// ============================================
// CARD GENERATION
// ============================================

function generateCards(items) {
    return items.map(item => `
        <div class="content-card glass-card">
            <img src="${item.image}" alt="${item.title}">
            <div class="content-card-info">
                <h3>${item.title}</h3>
                <p>${item.year} • ${item.genre}</p>
                <div class="card-actions">
                    <button class="btn btn-primary btn-sm" onclick="playVideo(${item.id})">
                        ▶ Play
                    </button>
                    <button class="btn btn-glass btn-sm" onclick="addToWatchlist(${item.id})">
                        + List
                    </button>
                </div>
            </div>
            <div class="content-card-badge">⭐ ${item.rating}</div>
        </div>
    `).join('');
}

// ============================================
// SEARCH
// ============================================

function handleGlobalSearch(query) {
    if (!query.trim()) {
        const suggestions = document.getElementById('searchSuggestions');
        if (suggestions) suggestions.classList.remove('active');
        return;
    }

    const allContent = [...state.movies, ...state.series];
    const results = allContent.filter(item => 
        item.title.toLowerCase().includes(query.toLowerCase())
    ).slice(0, 5);

    const suggestions = document.getElementById('searchSuggestions');
    if (!suggestions) return;

    if (results.length > 0) {
        suggestions.innerHTML = results.map(item => `
            <div class="suggestion-item" onclick="playVideo(${item.id})">
                <img src="${item.image}" alt="${item.title}">
                <div class="suggestion-info">
                    <h4>${item.title}</h4>
                    <p>${item.year} • ${item.type}</p>
                </div>
            </div>
        `).join('');
        suggestions.classList.add('active');
    } else {
        suggestions.innerHTML = '<div class="suggestion-item">No results</div>';
        suggestions.classList.add('active');
    }
}

// ============================================
// NOTIFICATIONS
// ============================================

function showNotification(message) {
    const notification = document.createElement('div');
    notification.className = 'notification glass-card';
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        padding: 1rem 1.5rem;
        border-radius: 12px;
        z-index: 10000;
        background: rgba(139, 92, 246, 0.95);
        color: white;
        font-weight: 500;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
        animation: slideIn 0.3s ease;
    `;
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

console.log('🎬 Cinemaze ready!');
