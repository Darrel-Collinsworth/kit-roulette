const appState = {
    folders: {
        kick: null,
        snare: null,
        hat: null,
        perc: null
    },
    generatedFiles: [] // Stores the FileSystemFileHandle for the generated kit
};

// Valid audio file extensions
const VALID_AUDIO_EXTENSIONS = ['.wav', '.mp3', '.aiff', '.aif'];

/**
 * Checks if a filename has a valid audio extension
 * @param {string} filename 
 * @returns {boolean}
 */
function isValidAudioFile(filename) {
    const lowerName = filename.toLowerCase();
    return VALID_AUDIO_EXTENSIONS.some(ext => lowerName.endsWith(ext));
}

/**
 * Recursively scans a directory handle and counts valid audio files.
 * @param {FileSystemDirectoryHandle} dirHandle 
 * @returns {Promise<number>} - Number of valid audio files found
 */
async function countAudioFiles(dirHandle) {
    let count = 0;
    try {
        for await (const entry of dirHandle.values()) {
            if (entry.kind === 'file') {
                if (isValidAudioFile(entry.name)) {
                    count++;
                }
            } else if (entry.kind === 'directory') {
                count += await countAudioFiles(entry);
            }
        }
    } catch (error) {
        console.warn(`Could not read directory ${dirHandle.name}`, error);
    }
    return count;
}

document.addEventListener('DOMContentLoaded', () => {
    console.log("Kit Roulette UI initialized.");
    
    // Add interactions for the folder selection
    const cards = document.querySelectorAll('.category-card');
    cards.forEach(card => {
        const btn = card.querySelector('.select-folder-btn');
        const status = card.querySelector('.status-text');
        const countDisplay = card.querySelector('.sample-count');
        
        // Extract the category from the card's ID (e.g., 'card-kick' -> 'kick')
        const categoryId = card.id.replace('card-', '');
        
        btn.addEventListener('click', async () => {
            try {
                // Request directory access
                const dirHandle = await window.showDirectoryPicker();
                
                // Store the handle in application state
                appState.folders[categoryId] = dirHandle;
                
                // Update UI: Loading state
                status.textContent = 'Scanning folder...';
                status.classList.remove('empty');
                countDisplay.textContent = '-- samples';
                card.style.borderColor = "var(--card-border)"; // reset highlight
                
                // Scan the directory for audio files
                const audioCount = await countAudioFiles(dirHandle);
                
                // Update UI with results
                status.textContent = `${dirHandle.name}/`;
                countDisplay.textContent = `${audioCount} samples`;
                
                // Highlight card slightly to show it's "active" and populated
                if (audioCount > 0) {
                    card.style.borderColor = "rgba(102, 252, 241, 0.5)";
                } else {
                    // Visual feedback if no files found
                    card.style.borderColor = "var(--error)";
                }

            } catch (error) {
                // User cancelled or browser denied access
                if (error.name !== 'AbortError') {
                    console.error("Error accessing directory:", error);
                    status.textContent = 'Error accessing folder';
                } else {
                    // If user aborts and there was no previous selection, reset
                    if (!appState.folders[categoryId]) {
                        status.textContent = 'No folder selected';
                        status.classList.add('empty');
                    }
                }
            }
        });
    });

    const spinBtn = document.querySelector('.spin-btn');
    const resultsArea = document.querySelector('.results-area');
    
    // Helper to generate a reel item element
    function createReelItem(text, isError = false) {
        const div = document.createElement('div');
        div.className = 'reel-item';
        if (isError) div.classList.add('error');
        
        let displayText = text;
        if (!isError && displayText.length > 12) {
            displayText = displayText.substring(0, 9) + '...';
        }
        div.textContent = displayText;
        return div;
    }

    spinBtn.addEventListener('click', async () => {

        // Simulate revealing results
        resultsArea.classList.remove('hidden');
        
        // Randomly select one file from each category
        const categories = ['kick', 'snare', 'hat', 'perc'];
        const newFiles = [];

        for (const cat of categories) {
            const handle = appState.folders[cat];
            let pickedFileHandle = null;
            
            if (handle) {
                const files = [];
                // Helper to collect files
                async function collect(dir) {
                    try {
                        for await (const entry of dir.values()) {
                            if (entry.kind === 'file' && isValidAudioFile(entry.name)) {
                                files.push(entry);
                            } else if (entry.kind === 'directory') {
                                await collect(entry);
                            }
                        }
                    } catch (e) {
                        console.warn('Error reading sub-directory', e);
                    }
                }
                
                await collect(handle);
                if (files.length > 0) {
                    pickedFileHandle = files[Math.floor(Math.random() * files.length)];
                }
            }
            newFiles.push(pickedFileHandle);
        }
        
        // Store selected files in state
        appState.generatedFiles = newFiles;
        
        // Animate Reels
        categories.forEach((cat, index) => {
            const track = document.getElementById(`track-${cat}`);
            const fileHandle = appState.generatedFiles[index];
            
            // Clear current track
            track.innerHTML = '';
            
            // Add dummy items for the motion blur spin effect
            // Reel duration increases left to right
            const dummyCount = 20 + (index * 8); 
            for (let i = 0; i < dummyCount; i++) {
                // Dummy names for visual blur
                const randomId = Math.floor(Math.random() * 999).toString().padStart(3, '0');
                track.appendChild(createReelItem(`SMPL_${randomId}.WAV`));
            }

            // Add the final result item at the very bottom
            if (fileHandle) {
                track.appendChild(createReelItem(fileHandle.name));
            } else {
                track.appendChild(createReelItem('NO FOLDER', true));
            }

            // Reset track position instantly to top
            track.style.transition = 'none';
            track.style.transform = 'translateY(0)';
            track.style.filter = 'none';

            // Force reflow
            void track.offsetWidth;

            // Animate to the bottom
            const itemHeight = 60; // Matches CSS height
            const finalY = -(dummyCount * itemHeight);
            
            // Stagger the reel stops (slot machine feel)
            const duration = 1500 + (index * 500); // 1.5s to 3.0s

            setTimeout(() => {
                // Hardware/analog easing: quick start, springy/bouncy settle
                track.style.transition = `transform ${duration}ms cubic-bezier(0.15, 0.85, 0.15, 1.05), filter ${duration * 0.8}ms ease-out`;
                track.style.filter = 'blur(4px)';
                track.style.transform = `translateY(${finalY}px)`;
                
                // Clear the motion blur right before it stops completely
                setTimeout(() => {
                    track.style.filter = 'blur(0)';
                }, duration * 0.6);

                // Add a subtle flash to the viewport when landing
                setTimeout(() => {
                    const viewport = track.parentElement;
                    viewport.style.background = 'rgba(102, 252, 241, 0.15)';
                    setTimeout(() => {
                        viewport.style.background = '#050505';
                    }, 100);
                }, duration);
            }, 50); // Small initial delay to ensure DOM updates
        });
    });

    // Playback functionality
    let audioContext = null;
    let playbackSourceNodes = [];
    const playBtn = document.querySelector('.play-all');

    playBtn.addEventListener('click', async () => {
        const validHandles = appState.generatedFiles.filter(handle => handle !== null);
        if (validHandles.length === 0) {
            alert("No valid samples generated to play.");
            return;
        }

        try {
            // Initialize AudioContext on user interaction
            if (!audioContext) {
                audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }

            // Stop any current playback
            if (playbackSourceNodes.length > 0) {
                playbackSourceNodes.forEach(source => {
                    try { source.stop(); } catch(e) {} 
                });
                playbackSourceNodes = [];
            }

            let startTime = audioContext.currentTime + 0.1; // slight delay for smooth start

            for (const handle of validHandles) {
                const file = await handle.getFile();
                const arrayBuffer = await file.arrayBuffer();
                const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

                const source = audioContext.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(audioContext.destination);
                source.start(startTime);
                playbackSourceNodes.push(source);

                // Queue next sample to play immediately after this one ends
                startTime += audioBuffer.duration;
            }
        } catch (error) {
            console.error("Playback error:", error);
            alert("Error playing audio files: " + error.message);
        }
    });

    // ZIP Export functionality
    const exportBtn = document.querySelector('.export-kit');
    exportBtn.addEventListener('click', async () => {
        if (typeof JSZip === 'undefined') {
            alert("JSZip library not loaded.");
            return;
        }

        const validHandles = appState.generatedFiles.filter(handle => handle !== null);
        if (validHandles.length === 0) {
            alert("No valid samples to export.");
            return;
        }

        try {
            const zip = new JSZip();
            const folder = zip.folder("Generated_Kit");

            for (const handle of validHandles) {
                const file = await handle.getFile();
                folder.file(file.name, file); // Preserve original filename
            }

            const blob = await zip.generateAsync({ type: "blob" });
            
            // Create a temporary link to trigger the download
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = 'kit-roulette.zip';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(link.href);

        } catch (error) {
            console.error("ZIP Generation error:", error);
            alert("Failed to generate ZIP: " + error.message);
        }
    });
});
