const fs = require('fs');
const path = require('path');

const dir = 'g:/VsWorkspace/badhon-uftb/presentSlid';
const slides = [
    '1_Introduction.html',
    '2_Database_Architecture.html',
    '3_Backend_Security.html',
    '4_Frontend_Ecosystem.html',
    '5_Core_CMS_Operations.html',
    '6_Future_Scalability.html',
    '7_Enterprise_Infrastructure.html'
];

slides.forEach((slide, index) => {
    const filePath = path.join(dir, slide);
    if (!fs.existsSync(filePath)) {
        console.warn('File not found:', filePath);
        return;
    }
    
    let content = fs.readFileSync(filePath, 'utf8');
    content = content.replace(/<!-- NAV_START -->[\s\S]*?<!-- NAV_END -->/g, '');

    const prevSlide = index > 0 ? slides[index - 1] : null;
    const nextSlide = index < slides.length - 1 ? slides[index + 1] : null;

    let prevBtn = prevSlide ? '<a href="' + prevSlide + '" class="nav-btn prev-btn">◀ Prev</a>' : '';
    let nextBtn = nextSlide ? '<a href="' + nextSlide + '" class="nav-btn next-btn">Next ▶</a>' : '';

    let prevJS = prevSlide ? "window.location.href = '" + prevSlide + "';" : "";
    let nextJS = nextSlide ? "window.location.href = '" + nextSlide + "';" : "";

    const navHTML = `
<!-- NAV_START -->
<style>
  .slide-nav-container { position: fixed; bottom: 30px; right: 30px; display: flex; gap: 15px; z-index: 999999; font-family: 'Inter', sans-serif; }
  .nav-btn { padding: 10px 24px; color: #00e1ab; text-decoration: none; border: 1px solid #00e1ab; border-radius: 8px; font-weight: 600; font-size: 14px; backdrop-filter: blur(12px); cursor: pointer; transition: all 0.2s; }
  .prev-btn { background: rgba(0,0,0,0.85); box-shadow: 0 4px 12px rgba(0,0,0,0.3); }
  .next-btn { background: rgba(0, 225, 171, 0.15); box-shadow: 0 4px 12px rgba(0, 225, 171, 0.15); }
  .nav-btn:hover { background: rgba(0, 225, 171, 0.3); }
</style>
<div class="slide-nav-container">
    ` + prevBtn + nextBtn + `
</div>
<script>
    document.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') {
            ` + nextJS + `
        } else if (e.key === 'ArrowLeft') {
            ` + prevJS + `
        }
    });
</script>
<!-- NAV_END -->
</body>`;

    if (content.includes('</body>')) {
        content = content.replace('</body>', navHTML);
    } else {
        content += navHTML;
    }

    fs.writeFileSync(filePath, content, 'utf8');
});

console.log('Navigation injected successfully.');
