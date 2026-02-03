export interface ChartData {
    label: string;
    value: number;
    color: string;
}

export function renderParliamentaryChart(data: ChartData[], includeLegend = false, fontBase64?: string): string {
    const TOTAL_SEATS = 500;
    const centerX = 260;
    const centerY = 280;
    const rows = [
        { radius: 100, seats: 30 },
        { radius: 115, seats: 34 },
        { radius: 130, seats: 39 },
        { radius: 145, seats: 43 },
        { radius: 160, seats: 48 },
        { radius: 175, seats: 52 },
        { radius: 190, seats: 57 },
        { radius: 205, seats: 61 },
        { radius: 220, seats: 66 },
        { radius: 235, seats: 70 },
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
        seatElements += `      <circle cx="${seat.x}" cy="${seat.y}" r="4.2" fill="${color}" />\n`;
    });

    let legendElements = "";
    let svgHeight = 310;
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
        svgHeight = 550;
        const legendXStart = 40;
        const legendYStart = 350;
        const colWidth = 220;
        const rowHeight = 35;

        data.forEach((item, idx) => {
            if (item.value > 0) {
                const col = idx % 2;
                const row = Math.floor(idx / 2);
                const x = legendXStart + (col * colWidth);
                const y = legendYStart + (row * rowHeight);

                legendElements += `
                  <rect x="${x}" y="${y}" width="16" height="16" rx="4" fill="${item.color}" />
                  <text x="${x + 24}" y="${y + 13}" font-size="14" font-weight="600" fill="#1E293B">
                    ${item.label}: ${item.value}
                  </text>
                `;
            }
        });

        const othersCount = TOTAL_SEATS - data.reduce((s, i) => s + i.value, 0);
        if (othersCount > 0) {
            const visibleDataLen = data.filter(i => i.value > 0).length;
            const col = visibleDataLen % 2;
            const row = Math.floor(visibleDataLen / 2);
            const x = legendXStart + (col * colWidth);
            const y = legendYStart + (row * rowHeight);
            legendElements += `
              <rect x="${x}" y="${y}" width="16" height="16" rx="4" fill="#040506ff" />
              <text x="${x + 24}" y="${y + 13}" font-size="14" font-weight="600" fill="#64748B">
                อื่นๆ / ยังไม่ตัดสินใจ: ${othersCount}
              </text>
            `;
        }
    }

    return `
    <svg width="520" height="${svgHeight}" viewBox="0 0 520 ${svgHeight}" xmlns="http://www.w3.org/2000/svg">
      ${styleBlock}
      <rect width="100%" height="100%" fill="#FFFFFF" />
      <text x="260" y="40" font-size="20" font-weight="700" text-anchor="middle" fill="#0F172A">ผลการทำนายเลือกตั้ง 2566</text>
      <text x="260" y="65" font-size="14" font-weight="500" text-anchor="middle" fill="#64748B">สภาผู้แทนราษฎร (500 ที่นั่ง)</text>

      <!-- Podium area -->
      <path d="M 235 280 L 285 280 L 275 300 L 245 300 Z" fill="#94A3B8" />
      <rect x="248" y="272" width="24" height="12" fill="#64748B" rx="2" />
      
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
    </style>
</head>
<body>
    <div class="container">
        <h1>ผลการทำนายเลือกตั้ง 2566</h1>
        <p class="desc">สภาผู้แทนราษฎร (500 ที่นั่ง)</p>
        ${svg}
        <div class="legend">
            ${legendItems}
        </div>
        <div style="margin-top: 1rem;">
            <a href="/" class="btn">สร้างคำทำนายใหม่</a>
        </div>
    </div>
</body>
</html>
  `;
}
