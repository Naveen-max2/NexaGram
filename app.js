import { auth, db, storage } from './firebase-config.js';
import { 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged,
    updateProfile 
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { 
    collection, 
    addDoc, 
    doc,
    updateDoc, 
    arrayUnion, 
    arrayRemove, 
    query, 
    orderBy, 
    limit, 
    onSnapshot 
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { 
    ref, 
    uploadBytes, 
    getDownloadURL 
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-storage.js";

// Central Platform Core State Map Matrix
const NexaState = {
    user: null,
    activeView: 'feed-subview',
    postsCache: [],
    isSignUpLayout: false,
    stagedUploadObject: null
};

// Initialize Application Lifecycles on Document Complete
document.addEventListener("DOMContentLoaded", () => {
    initViewRouter();
    initIdentityMonitoring();
    registerFormTriggers();
    registerUploadPipeline();
});

// System Toast Notifications Controller
function sendNotificationToast(message) {
    const container = document.getElementById('toast-container');
    const element = document.createElement('div');
    element.className = 'toast';
    element.innerText = message;
    container.appendChild(element);
    setTimeout(() => element.remove(), 4000);
}

// Single Page Application Multi-View System Controller
function initViewRouter() {
    document.querySelectorAll('.nav-item[data-target], #nav-chat-btn').forEach(trigger => {
        trigger.addEventListener('click', (e) => {
            const destination = e.currentTarget.getAttribute('data-target');
            navigateToSubview(destination);
        });
    });
}

function navigateToSubview(targetViewId) {
    document.querySelectorAll('.subview').forEach(view => view.classList.add('hidden'));
    document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
    
    const activeCanvas = document.getElementById(targetViewId);
    if (activeCanvas) {
        activeCanvas.classList.remove('hidden');
        NexaState.activeView = targetViewId;
        
        const activeNavButton = document.querySelector(`.nav-item[data-target="${targetViewId}"]`);
        if (activeNavButton) activeNavButton.classList.add('active');
        
        // Lazy-load contexts conditionally
        if (targetViewId === 'profile-subview') compileProfileGrid();
        if (targetViewId === 'search-subview') compileExploreGrid();
    }
}

// Identity Provider State Synchronization Engine
function initIdentityMonitoring() {
    const shield = document.getElementById('screen-loader');
    onAuthStateChanged(auth, (authenticatedUser) => {
        if (authenticatedUser) {
            NexaState.user = authenticatedUser;
            document.getElementById('auth-view').classList.add('hidden');
            document.getElementById('app-shell').classList.remove('hidden');
            
            // Sync user UI layers
            document.getElementById('user-current-avatar').src = authenticatedUser.photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150';
            document.getElementById('profile-username-display').innerHTML = `${authenticatedUser.displayName || 'creator'} <i class="fa-solid fa-circle-check verification-badge"></i>`;
            
            bindLiveFeedStream();
        } else {
            NexaState.user = null;
            document.getElementById('app-shell').classList.add('hidden');
            document.getElementById('auth-view').classList.remove('hidden');
        }
        shield.classList.add('fade-out');
    });
}

// Security Authorization Portal Subroutines
function registerFormTriggers() {
    const form = document.getElementById('auth-form');
    const toggleLink = document.getElementById('auth-toggle-btn');
    
    toggleLink.addEventListener('click', (e) => {
        e.preventDefault();
        NexaState.isSignUpLayout = !NexaState.isSignUpLayout;
        document.querySelectorAll('.signup-only').forEach(field => field.classList.toggle('hidden'));
        document.getElementById('auth-submit-btn').innerText = NexaState.isSignUpLayout ? "Create Profiling Stream" : "Sign In";
        document.getElementById('auth-switch-text').innerText = NexaState.isSignUpLayout ? "Already active down link?" : "New to NexaGram?";
        toggleLink.innerText = NexaState.isSignUpLayout ? "Sign In Here" : "Create Account";
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const mail = document.getElementById('auth-email').value;
        const cipher = document.getElementById('auth-password').value;
        
        try {
            if (NexaState.isSignUpLayout) {
                const handle = document.getElementById('auth-username').value || 'explorer';
                const resolution = await createUserWithEmailAndPassword(auth, mail, cipher);
                await updateProfile(resolution.user, { 
                    displayName: handle, 
                    photoURL: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150' 
                });
                sendNotificationToast("Profile generated successfully.");
            } else {
                await signInWithEmailAndPassword(auth, mail, cipher);
                sendNotificationToast("Identity verification cleared.");
            }
        } catch (error) {
            sendNotificationToast(`Authorization Fail: ${error.message}`);
        }
    });

    document.getElementById('logout-btn').addEventListener('click', () => {
        signOut(auth).then(() => sendNotificationToast("Authentication session destroyed."));
    });
}

// Media Upload Pipeline Processing Architecture
function registerUploadPipeline() {
    const panel = document.getElementById('upload-modal');
    const openBtn = document.getElementById('trigger-upload-btn');
    const closeBtn = document.getElementById('close-upload-modal');
    const fieldDrop = document.getElementById('dropzone');
    const mediaInput = document.getElementById('post-file-input');

    openBtn.addEventListener('click', () => panel.classList.remove('hidden'));
    closeBtn.addEventListener('click', () => panel.classList.add('hidden'));
    fieldDrop.addEventListener('click', () => mediaInput.click());

    mediaInput.addEventListener('change', (event) => {
        const fileObj = event.target.files[0];
        if (fileObj) {
            NexaState.stagedUploadObject = fileObj;
            const parser = new FileReader();
            parser.onload = (e) => {
                const targetImg = document.getElementById('post-preview-img');
                targetImg.src = e.target.result;
                targetImg.classList.remove('hidden');
                fieldDrop.querySelector('.dropzone-icon').classList.add('hidden');
                fieldDrop.querySelector('p').classList.add('hidden');
            };
            parser.readAsDataURL(fileObj);
        }
    });

    document.getElementById('submit-post-btn').addEventListener('click', executePostBroadcast);
}

async function executePostBroadcast() {
    if (!NexaState.stagedUploadObject) return sendNotificationToast("Please stage a file to broadcast.");
    const textContext = document.getElementById('post-caption').value;
    const buttonNode = document.getElementById('submit-post-btn');
    
    buttonNode.disabled = true;
    buttonNode.innerText = "Encrypting Data Stream...";
    
    try {
        const locationReference = ref(storage, `feeds/${Date.now()}_${NexaState.stagedUploadObject.name}`);
        const streamResult = await uploadBytes(locationReference, NexaState.stagedUploadObject);
        const externalMediaUrl = await getDownloadURL(streamResult.ref);
        
        await addDoc(collection(db, "posts"), {
            authorUid: NexaState.user.uid,
            username: NexaState.user.displayName,
            avatarUrl: NexaState.user.photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
            mediaUrl: externalMediaUrl,
            caption: textContext,
            likesArray: [],
            timestampId: Date.now()
        });
        
        sendNotificationToast("Broadcast distributed successfully.");
        panel.classList.add('hidden');
        // Clear state handles
        document.getElementById('post-caption').value = '';
        document.getElementById('post-preview-img').classList.add('hidden');
        fieldDrop.querySelector('.dropzone-icon').classList.remove('hidden');
        fieldDrop.querySelector('p').classList.remove('hidden');
        NexaState.stagedUploadObject = null;
    } catch (err) {
        sendNotificationToast(`Upload Exception Intercepted: ${err.message}`);
    } finally {
        buttonNode.disabled = false;
        buttonNode.innerText = "Launch Broadcast";
        document.getElementById('upload-modal').classList.add('hidden');
    }
}

// Live Synchronized Feed Pipelines (Firestore Subscriptions)
function bindLiveFeedStream() {
    const displayFeedBox = document.getElementById('feed-posts-container');
    const queryConstraint = query(collection(db, "posts"), orderBy("timestampId", "desc"), limit(30));
    
    onSnapshot(queryConstraint, (querySnapshot) => {
        displayFeedBox.innerHTML = '';
        NexaState.postsCache = [];
        
        if (querySnapshot.empty) {
            displayFeedBox.innerHTML = '<div class="post-skeleton glass-panel" style="display:flex; align-items:center; justify-content:center;">No digital matrix streams active.</div>';
            return;
        }

        querySnapshot.forEach((documentRecord) => {
            const dataObject = documentRecord.data();
            dataObject.id = documentRecord.id;
            NexaState.postsCache.push(dataObject);
            
            const postCanvasElement = document.createElement('article');
            postCanvasElement.className = 'post-element glass-panel';
            const userHasLiked = dataObject.likesArray.includes(NexaState.user?.uid);
            
            postCanvasElement.innerHTML = `
                <div class="post-header">
                    <div class="post-creator-profile">
                        <img src="${dataObject.avatarUrl}" class="post-creator-avatar" alt="User">
                        <strong>${dataObject.username}</strong>
                    </div>
                    <i class="fa-solid fa-ellipsis"></i>
                </div>
                <div class="post-media-frame" data-id="${dataObject.id}">
                    <img src="${dataObject.mediaUrl}" alt="Feed Media" loading="lazy">
                </div>
                <div class="post-actions-panel">
                    <div class="action-cluster-left">
                        <i class="fa-heart ${userHasLiked ? 'fa-solid liked' : 'fa-regular'}" data-action="like" data-id="${dataObject.id}"></i>
                        <i class="fa-regular fa-comment"></i>
                        <i class="fa-regular fa-paper-plane"></i>
                    </div>
                    <i class="fa-regular fa-bookmark"></i>
                </div>
                <div class="post-details-block">
                    <span class="post-metric-likes">${dataObject.likesArray.length} reactions</span>
                    <p><strong>${dataObject.username}</strong> ${dataObject.caption}</p>
                </div>
            `;
            
            // Standard action node execution mapping
            postCanvasElement.querySelector('[data-action="like"]').addEventListener('click', (e) => toggleLikeState(e.target));
            
            // Double Tap Engine Core
            postCanvasElement.querySelector('.post-media-frame').addEventListener('dblclick', () => {
                const standardLikeHeartNode = postCanvasElement.querySelector('[data-action="like"]');
                if (!standardLikeHeartNode.classList.contains('liked')) {
                    toggleLikeState(standardLikeHeartNode);
                }
            });

            displayFeedBox.appendChild(postCanvasElement);
        });
        
        // Sync static post counters
        document.getElementById('stat-posts').innerText = NexaState.postsCache.filter(item => item.authorUid === NexaState.user.uid).length;
    });
}

// Optimistic Real-time Toggle Handler
async function toggleLikeState(targetHeartNode) {
    const postRecordId = targetHeartNode.getAttribute('data-id');
    const targetDatabaseDocument = doc(db, "posts", postRecordId);
    const selfAuthenticatedId = NexaState.user.uid;
    
    if (targetHeartNode.classList.contains('liked')) {
        targetHeartNode.className = 'fa-regular fa-heart';
        await updateDoc(targetDatabaseDocument, { likesArray: arrayRemove(selfAuthenticatedId) });
    } else {
        targetHeartNode.className = 'fa-solid fa-heart liked';
        await updateDoc(targetDatabaseDocument, { likesArray: arrayUnion(selfAuthenticatedId) });
    }
}

// Auxiliary Processing Grid Compilers
function compileProfileGrid() {
    const profileGridBox = document.getElementById('profile-grid');
    profileGridBox.innerHTML = '';
    const filteredUserArray = NexaState.postsCache.filter(p => p.authorUid === NexaState.user?.uid);
    
    filteredUserArray.forEach(post => {
        const structuralCell = document.createElement('div');
        structuralCell.className = 'grid-item-media';
        structuralCell.innerHTML = `<img src="${post.mediaUrl}" alt="Personal segment" loading="lazy">`;
        profileGridBox.appendChild(structuralCell);
    });
}

function compileExploreGrid() {
    const baseExploreBox = document.getElementById('explore-grid');
    baseExploreBox.innerHTML = '';
    NexaState.postsCache.forEach(post => {
        const structuralCell = document.createElement('div');
        structuralCell.className = 'grid-item-media';
        structuralCell.innerHTML = `<img src="${post.mediaUrl}" alt="Discovery node" loading="lazy">`;
        baseExploreBox.appendChild(structuralCell);
    });
}