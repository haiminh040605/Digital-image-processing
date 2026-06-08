let originalMat = null;
let processedMat = null;
let currentAlgo = 'gaussian';
let isOpenCvReady = false;

// Render KaTeX
document.addEventListener("DOMContentLoaded", () => {
    try {
        katex.render("G(x,y) = \\frac{1}{2\\pi\\sigma^2} e^{-\\frac{x^2+y^2}{2\\sigma^2}}", document.getElementById("math-kernel"), { throwOnError: false });
        katex.render("g = f * G", document.getElementById("math-conv"), { throwOnError: false });
        katex.render("G(u,v) = F(u,v) \\cdot H(u,v)", document.getElementById("math-freq"), { throwOnError: false });
    } catch(e) {
        console.error("KaTeX error:", e);
    }
});

// Setup File Upload
const uploadArea = document.getElementById('upload-area');
const fileInput = document.getElementById('file-input');

uploadArea.addEventListener('click', () => fileInput.click());
uploadArea.addEventListener('dragover', (e) => { 
    e.preventDefault(); 
    uploadArea.style.borderColor = 'var(--accent-primary)'; 
    uploadArea.style.backgroundColor = '#eff6ff';
});
uploadArea.addEventListener('dragleave', () => {
    uploadArea.style.borderColor = 'var(--border-light)';
    uploadArea.style.backgroundColor = 'var(--bg-input)';
});
uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.style.borderColor = 'var(--border-light)';
    uploadArea.style.backgroundColor = 'var(--bg-input)';
    if (e.dataTransfer.files.length) {
        loadImage(e.dataTransfer.files[0]);
    }
});
fileInput.addEventListener('change', (e) => {
    if (e.target.files.length) {
        loadImage(e.target.files[0]);
    }
});

function loadImage(file) {
    if (!isOpenCvReady) {
        alert("Hệ thống OpenCV đang tải, vui lòng đợi vài giây rồi thử lại!");
        return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
            try {
                if (originalMat) originalMat.delete();
                
                // create Mat from Image
                let src = cv.imread(img);
                
                // Convert to standard 3-channel RGB to prevent any alpha channel issues during processing
                originalMat = new cv.Mat();
                cv.cvtColor(src, originalMat, cv.COLOR_RGBA2RGB);
                src.delete();
                
                // Show input
                cv.imshow('canvas-input', originalMat);
                
                // Process output
                processImage();
            } catch (err) {
                console.error("Lỗi khi load ảnh:", err);
                alert("Có lỗi xảy ra khi đọc ảnh. Vui lòng thử ảnh khác.");
            }
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

// Slider Events
const kernelSlider = document.getElementById('kernel-slider');
const sigmaSlider = document.getElementById('sigma-slider');
const kernelVal = document.getElementById('kernel-val');
const sigmaVal = document.getElementById('sigma-val');

kernelSlider.addEventListener('input', (e) => {
    let val = parseInt(e.target.value);
    if (val % 2 === 0) { val += 1; e.target.value = val; } // force odd
    kernelVal.innerText = val;
    processImage();
});

sigmaSlider.addEventListener('input', (e) => {
    sigmaVal.innerText = e.target.value;
    processImage();
});

function processImage() {
    if (!originalMat || !isOpenCvReady) return;

    try {
        if (processedMat) processedMat.delete();
        processedMat = new cv.Mat();

        if (currentAlgo === 'gaussian') {
            const ksize = parseInt(kernelSlider.value);
            const sigma = parseFloat(sigmaSlider.value);
            // Apply GaussianBlur
            cv.GaussianBlur(originalMat, processedMat, new cv.Size(ksize, ksize), sigma, sigma, cv.BORDER_DEFAULT);
        } else {
            originalMat.copyTo(processedMat);
        }

        // Draw to output canvas
        cv.imshow('canvas-output', processedMat);
        calculateMetrics();
    } catch (err) {
        console.error("Lỗi khi xử lý ảnh:", err);
    }
}

function calculateMetrics() {
    if (!originalMat || !processedMat) return;
    
    try {
        // PSNR Calculation
        let diff = new cv.Mat();
        cv.absdiff(originalMat, processedMat, diff);
        diff.convertTo(diff, cv.CV_32F);
        diff = diff.mul(diff); // diff^2
        let s = cv.sumElements(diff);
        let sse = s[0] + s[1] + s[2];
        
        if (sse <= 1e-10) {
            document.getElementById('psnr-val').innerText = '∞ dB';
            document.getElementById('ssim-val').innerText = '1.0000';
        } else {
            let mse = sse / (originalMat.channels() * originalMat.total());
            let psnr = 10.0 * Math.log10((255 * 255) / mse);
            document.getElementById('psnr-val').innerText = psnr.toFixed(2) + ' dB';
            
            // Approximation of SSIM for frontend
            let ssim_approx = 1.0 - (mse / (255*255));
            ssim_approx = Math.max(0, ssim_approx);
            let ssim_display = Math.pow(ssim_approx, 4).toFixed(4);
            document.getElementById('ssim-val').innerText = ssim_display;
        }
        diff.delete();
    } catch(err) {
        console.error("Lỗi tính metrics:", err);
    }
}

// Download function
document.getElementById('btn-download').addEventListener('click', () => {
    if (!processedMat) {
        alert("Chưa có ảnh kết quả để tải!");
        return;
    }
    const canvas = document.getElementById('canvas-output');
    const link = document.createElement('a');
    link.download = 'processed_image.png';
    link.href = canvas.toDataURL();
    link.click();
});

// Initialize OpenCV
function onOpenCvReady() {
    console.log("OpenCV.js Ready");
    isOpenCvReady = true;
    
    // Auto-load a sample text prompt or image if needed
    // For now, let the user upload
}

// Copy Code
document.getElementById('btn-copy').addEventListener('click', () => {
    const code = `import cv2

img = cv2.imread('input.jpg')
blurred = cv2.GaussianBlur(img, (15, 15), 5)
cv2.imwrite('blurred.jpg', blurred)`;
    navigator.clipboard.writeText(code);
    const btn = document.getElementById('btn-copy');
    btn.innerText = "Copied!";
    setTimeout(() => btn.innerText = "Copy", 2000);
});
