const generateBtn = document.getElementById('generateBtn');
const generateStatus = document.getElementById('generateStatus');
const spinner = document.querySelector('.spinner');
const btnText = document.querySelector('.btn-text');

const startScanBtn = document.getElementById('startScanBtn');
const stopScanBtn = document.getElementById('stopScanBtn');
const scanOverlay = document.getElementById('scanOverlay');
const scanResultText = document.getElementById('scanResultText');
const scanNameText = document.getElementById('scanNameText');

let html5QrCode;

// Generate QR Codes
generateBtn.addEventListener('click', async () => {
    // UI Update
    generateBtn.disabled = true;
    spinner.classList.remove('hidden');
    btnText.textContent = 'Generating...';
    generateStatus.textContent = '';
    generateStatus.className = 'status-message';

    try {
        const response = await fetch('/generate', { method: 'POST' });
        const data = await response.json();

        if (data.success) {
            generateStatus.textContent = data.message;
            generateStatus.classList.add('status-success');
        } else {
            generateStatus.textContent = data.message;
            generateStatus.classList.add('status-error');
        }
    } catch (err) {
        generateStatus.textContent = 'Failed to generate passes.';
        generateStatus.classList.add('status-error');
    }

    // Restore UI
    spinner.classList.add('hidden');
    btnText.textContent = 'Generate QR Codes';
    generateBtn.disabled = false;
});


// QR Scanner Logic
async function onScanSuccess(decodedText, decodedResult) {
    console.log(`Scan result: ${decodedText}`);

    // Pause scanning for a moment to prevent multi-fires
    html5QrCode.pause();

    try {
        const response = await fetch('/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ qr_data: decodedText })
        });

        const data = await response.json();
        showScanResult(data);

        // Resume after 5 seconds
        setTimeout(() => {
            html5QrCode.resume();
            scanOverlay.classList.add('hidden');
        }, 5000);

    } catch (err) {
        showScanResult({ success: false, message: 'Network error checking pass.' });
        setTimeout(() => {
            html5QrCode.resume();
            scanOverlay.classList.add('hidden');
        }, 5000);
    }
}

function showScanResult(data) {
    scanOverlay.classList.remove('hidden', 'warning', 'error');

    if (data.success) {
        if (data.already_verified) {
            scanOverlay.classList.add('warning');
            scanResultText.textContent = 'Already Verified!';
            scanNameText.textContent = data.name;
        } else {
            scanResultText.textContent = 'Verified Successfully!';
            scanNameText.textContent = data.name;
            // Update the verified count on screen
            const verifiedEl = document.getElementById('verifiedPasses');
            verifiedEl.textContent = parseInt(verifiedEl.textContent) + 1;

            // Append dynamically to the list on screen if missing
            const list = document.querySelector('.verified-list');
            if (list) {
                const emptyMsg = list.querySelector('.empty-list');
                if (emptyMsg) emptyMsg.remove();
                const newItem = document.createElement('div');
                newItem.style.cssText = 'background: rgba(255, 255, 255, 0.05); padding: 1rem; border-radius: 0.75rem; display: flex; flex-direction: column; gap: 0.25rem; border: 1px solid rgba(255, 255, 255, 0.05);';
                newItem.innerHTML = `
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <strong style="color: #fff;">${data.name}</strong>
                        <span class="badge" style="background: #10b981; color: #fff; padding: 0.25rem 0.75rem; border-radius: 1rem; font-size: 0.8rem; font-weight: 600;">Scanned Now</span>
                    </div>
                    <span class="user-email" style="color: #cbd5e1; font-size: 0.9rem;">${data.details ? data.details['Email'] : ''}</span>
                `;
                list.prepend(newItem);
            }
        }

        // Show details tab
        const scanDetails = document.getElementById('scanDetails');
        if (data.details) {
            document.getElementById('detailEmail').textContent = data.details['Email'];
            document.getElementById('detailPayment').textContent = data.details['Payment Method'];
            document.getElementById('detailTotalPasses').textContent = data.details['Total Passes'];
            scanDetails.classList.remove('hidden');
        } else {
            scanDetails.classList.add('hidden');
        }

    } else {
        scanOverlay.classList.add('error');
        scanResultText.textContent = 'Invalid Pass';
        scanNameText.textContent = data.message || 'Pass not found.';
        document.getElementById('scanDetails').classList.add('hidden');
    }
}

function onScanFailure(error) {
    // handle scan failure, usually better to ignore and keep scanning
}

startScanBtn.addEventListener('click', () => {
    html5QrCode = new Html5Qrcode("reader");

    html5QrCode.start(
        { facingMode: "environment" }, // Prefer back camera
        {
            fps: 10,
            qrbox: { width: 250, height: 250 }
        },
        onScanSuccess,
        onScanFailure
    ).then(() => {
        startScanBtn.classList.add('hidden');
        stopScanBtn.classList.remove('hidden');
    }).catch((err) => {
        console.error("Error starting scanner", err);
        alert("Camera access denied or no camera found.");
    });
});

stopScanBtn.addEventListener('click', () => {
    if (html5QrCode) {
        html5QrCode.stop().then(() => {
            startScanBtn.classList.remove('hidden');
            stopScanBtn.classList.add('hidden');
            scanOverlay.classList.add('hidden');
        }).catch(err => {
            console.error("Failed to stop scanner", err);
        });
    }
});
