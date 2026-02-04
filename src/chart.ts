export interface ChartData {
    label: string;
    value: number;
    color: string;
}

export function renderParliamentaryChart(data: ChartData[], includeLegend = false, fontBase64?: string): string {
    const TOTAL_SEATS = 500;

    // Adjust dimensions for OG image (1200x630) vs regular (520x310)
    let svgWidth = 520;
    let svgHeight = 310;
    let centerX = 260;
    let centerY = 280;
    let seatDotRadius = 4.2;

    // Scale radii depending on mode
    let radii = [100, 115, 130, 145, 160, 175, 190, 205, 220, 235];

    if (includeLegend) {
        svgWidth = 1200;
        svgHeight = 630;
        centerX = 600;
        centerY = 480;
        seatDotRadius = 7.2;
        // Scale radii for larger canvas
        radii = [180, 205, 230, 255, 280, 305, 330, 355, 380, 405];
    }

    const rows = [
        { radius: radii[0], seats: 30 },
        { radius: radii[1], seats: 34 },
        { radius: radii[2], seats: 39 },
        { radius: radii[3], seats: 43 },
        { radius: radii[4], seats: 48 },
        { radius: radii[5], seats: 52 },
        { radius: radii[6], seats: 57 },
        { radius: radii[7], seats: 61 },
        { radius: radii[8], seats: 66 },
        { radius: radii[9], seats: 70 },
    ];

    // Recalculate seats to exactly 500 if the predefined ones don't match
    const predefinedTotal = rows.reduce((sum, r) => sum + r.seats, 0);
    if (predefinedTotal !== TOTAL_SEATS) {
        rows[rows.length - 1].seats += (TOTAL_SEATS - predefinedTotal);
    }

    // Flatten seat data: map each seat index (0-499) to a color
    const seatColors: string[] = [];
    data.forEach(item => {
        for (let i = 0; i < item.value; i++) {
            if (seatColors.length < TOTAL_SEATS) {
                seatColors.push(item.color);
            }
        }
    });

    while (seatColors.length < TOTAL_SEATS) {
        seatColors.push("#040506ff");
    }

    let seatElements = "";

    interface SeatPos {
        x: number;
        y: number;
        angle: number;
    }
    const allSeats: SeatPos[] = [];

    rows.forEach((row, rowIdx) => {
        const angleStep = Math.PI / (row.seats - 1);

        for (let i = 0; i < row.seats; i++) {
            const angle = Math.PI + i * angleStep;
            const x = centerX + row.radius * Math.cos(angle);
            const y = centerY + row.radius * Math.sin(angle);
            allSeats.push({ x, y, angle });
        }
    });

    // Sort seats by angle to fill left-to-right
    allSeats.sort((a, b) => a.angle - b.angle);

    allSeats.forEach((seat, idx) => {
        const color = seatColors[idx] || "#040506ff";
        seatElements += `      <circle cx="${seat.x}" cy="${seat.y}" r="${seatDotRadius}" fill="${color}" />\n`;
    });

    let legendElements = "";
    let styleBlock = "";

    if (fontBase64) {
        styleBlock = `
          <style>
            @font-face {
              font-family: 'ThaiFont';
              src: url(data:font/ttf;base64,${fontBase64});
            }
            text { font-family: 'ThaiFont', sans-serif !important; }
          </style>
        `;
    }
    if (includeLegend) {
        const legendXStart = 100;
        const legendYStart = 540;
        const colWidth = 260;
        const rowHeight = 40;
        const maxCols = 4;

        data.forEach((item, idx) => {
            if (item.value > 0) {
                const col = idx % maxCols;
                const row = Math.floor(idx / maxCols);
                const x = legendXStart + (col * colWidth);
                const y = legendYStart + (row * rowHeight);

                legendElements += `
                  <rect x="${x}" y="${y}" width="20" height="20" rx="6" fill="${item.color}" />
                  <text x="${x + 28}" y="${y + 15}" font-size="18" font-weight="600" fill="#1E293B">
                    ${item.label}: ${item.value}
                  </text>
                `;
            }
        });

        const othersCount = TOTAL_SEATS - data.reduce((s, i) => s + i.value, 0);
        if (othersCount > 0) {
            const visibleDataLen = data.filter(i => i.value > 0).length;
            const col = visibleDataLen % maxCols;
            const row = Math.floor(visibleDataLen / maxCols);
            const x = legendXStart + (col * colWidth);
            const y = legendYStart + (row * rowHeight);
            legendElements += `
              <rect x="${x}" y="${y}" width="20" height="20" rx="6" fill="#040506ff" />
              <text x="${x + 28}" y="${y + 15}" font-size="18" font-weight="600" fill="#64748B">
                อื่นๆ: ${othersCount}
              </text>
            `;
        }
    }

    return `
    <svg width="${svgWidth}" height="${svgHeight}" viewBox="0 0 ${svgWidth} ${svgHeight}" xmlns="http://www.w3.org/2000/svg">
      ${styleBlock}
      <rect width="100%" height="100%" fill="#FFFFFF" />
      <!-- Podium area -->
      <path d="M ${centerX - 25} ${centerY} L ${centerX + 25} ${centerY} L ${centerX + 15} ${centerY + 20} L ${centerX - 15} ${centerY + 20} Z" fill="#94A3B8" />
      <rect x="${centerX - 12}" y="${centerY - 8}" width="24" height="12" fill="#64748B" rx="2" />
      
${seatElements}
${legendElements}
    </svg>
  `;
}

export function renderFullPage(title: string, svg: string, description: string, url: string, data: ChartData[]): string {
    const legendItems = data.map(d => `
        <div class="legend-item">
            <div class="color-box" style="background: ${d.color}"></div>
            <span>${d.label}: ${d.value}</span>
        </div>
    `).join("");

    return `
<!DOCTYPE html>
<html lang="th">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${title}</title>
    <meta name="description" content="${description}">
    
    <!-- Open Graph / Facebook -->
    <meta property="og:type" content="website">
    <meta property="og:url" content="${url}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:image" content="${url.replace("/c?", "/og?")}">

    <!-- Twitter -->
    <meta property="twitter:card" content="summary_large_image">
    <meta property="twitter:url" content="${url}">
    <meta property="twitter:title" content="${title}">
    <meta property="twitter:description" content="${description}">
    <meta property="twitter:image" content="${url.replace("/c?", "/og?")}">

    <style>
        body { font-family: 'Inter', system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #f8fafc; color: #1e293b; }
        .container { background: white; padding: 2.5rem; border-radius: 12px; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1); text-align: center; max-width: 600px; width: 90%; }
        svg { width: 100%; height: auto; margin: 2rem 0; }
        .legend { margin-top: 2rem; display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 0.75rem; text-align: left; border-top: 1px solid #e2e8f0; padding-top: 1.5rem; }
        .legend-item { display: flex; align-items: center; font-size: 0.85rem; font-weight: 500; }
        .color-box { width: 12px; height: 12px; margin-right: 8px; border-radius: 3px; }
        h1 { margin: 0 0 0.5rem 0; font-size: 1.5rem; color: #0f172a; }
        p.desc { color: #64748b; margin-bottom: 0; font-size: 0.95rem; }
        .btn { display: inline-block; margin-top: 2rem; background: #2563eb; color: white; border: none; padding: 0.75rem 1.5rem; border-radius: 6px; cursor: pointer; text-decoration: none; font-size: 0.9rem; font-weight: 600; transition: background 0.2s; }
        .btn:hover { background: #1d4ed8; }
        .share-buttons { margin-top: 2rem; display: flex; gap: 0.75rem; justify-content: center; flex-wrap: wrap; }
        .share-btn { display: flex; align-items: center; justify-content: center; width: 36px; height: 36px; border-radius: 8px; text-decoration: none; color: white; transition: opacity 0.2s; }
        .share-btn:hover { opacity: 0.9; }
        .share-btn.x { background: #000000; }
        .share-btn.threads { background: #000000; }
        .share-btn.facebook { background: #1877F2; }
        .share-btn svg { width: 20px; height: 20px; fill: currentColor; }
    </style>
</head>
<body>
    <div class="container">
        <h1>ทำนายเลือกตั้ง 2569</h1>
        <p class="desc">สภาผู้แทนราษฎร (500 ที่นั่ง)</p>
        ${svg}
        <div class="legend">
            ${legendItems}
        </div>

        <div class="share-buttons">
            <a href="https://x.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}" target="_blank" class="share-btn x" title="Share on X">
                <svg viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
            </a>
            <a href="https://www.threads.net/intent/post?text=${encodeURIComponent(title + ' ' + url)}" target="_blank" class="share-btn threads" title="Share on Threads">
                <svg viewBox="0 0 24 24"><path d="M12 24c-6.617 0-12-5.383-12-12s5.383-12 12-12 12 5.383 12 12-5.383 12-12 12zm0-22c-5.514 0-10 4.486-10 10s4.486 10 10 10 10-4.486 10-10-4.486-10-10-10zm0 15c-2.757 0-5-2.243-5-5s2.243-5 5-5 5 2.243 5 5-2.243 5-5 5zm0-8c-1.654 0-3 1.346-3 3s1.346 3 3 3 3-1.346 3-3-1.346-3-3-3z"/></svg>
            </a>
            <a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" class="share-btn facebook" title="Share on Facebook">
                <svg viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-0.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
            </a>
        </div>

        <div style="margin-top: 1rem;">
            <a href="/" class="btn">สร้างคำทำนายใหม่</a>
        </div>
    </div>
</body>
</html>
  `;
}
