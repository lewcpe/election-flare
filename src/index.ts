import { PARTIES } from './parties_data';
import { renderParliamentaryChart, renderFullPage, ChartData } from './chart';
import { initWasm, Resvg } from '@resvg/resvg-wasm';
// @ts-ignore
import resvgWasm from '../node_modules/@resvg/resvg-wasm/index_bg.wasm';

// Import types for better stability
import type { ExecutionContext } from '@cloudflare/workers-types';

let wasmInitPromise: Promise<void> | null = null;
let thaiFont: Uint8Array | null = null;

async function ensureWasm() {
    if (!wasmInitPromise) {
        wasmInitPromise = (async () => {
            console.log("Initializing WASM...");
            await initWasm(resvgWasm);
            console.log("WASM initialized.");
        })();
    }
    await wasmInitPromise;

    if (!thaiFont) {
        console.log("Loading Thai font...");
        try {
            // Use the correct Noto Sans Thai variable font URL
            const fontUrl = 'https://github.com/google/fonts/raw/main/ofl/notosansthai/NotoSansThai%5Bwdth%2Cwght%5D.ttf';
            const fontResp = await fetch(fontUrl);
            if (!fontResp.ok) throw new Error(`Font download failed: ${fontResp.status}`);
            thaiFont = new Uint8Array(await fontResp.arrayBuffer());
            console.log(`Thai font loaded: ${thaiFont.length} bytes`);
        } catch (e) {
            console.error("Error loading font:", e);
        }
    }
}

export default {
    async fetch(request: Request, env: any, ctx: ExecutionContext): Promise<Response> {
        const url = new URL(request.url);
        const path = url.pathname;

        if (path === "/") {
            return renderHome();
        }

        if (path === "/c") {
            return renderChart(url);
        }

        if (path === "/og") {
            await ensureWasm();
            return renderOGImage(url);
        }

        return new Response("Not Found", { status: 404 });
    },
};

function renderHome(): Response {
    const partyOptions = PARTIES.map(p => `<option value="${p.id}">${p.number}. ${p.name}</option>`).join("");

    const html = `
<!DOCTYPE html>
<html lang="th">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>สร้างคำทำนายเลือกตั้ง 2569 - Election Flare</title>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
    <style>
        body { font-family: 'Inter', system-ui, sans-serif; background: #f8fafc; margin: 0; padding: 2rem; display: flex; flex-direction: column; align-items: center; color: #1e293b; }
        .container { background: white; padding: 2.5rem; border-radius: 12px; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1); max-width: 600px; width: 100%; }
        h1 { margin-bottom: 2rem; text-align: center; font-size: 1.5rem; color: #0f172a; }
        .row { display: flex; gap: 1rem; align-items: center; margin-bottom: 1rem; padding: 0.75rem; background: #f1f5f9; border-radius: 8px; }
        select { flex: 2; padding: 0.5rem; border: 1px solid #cbd5e1; border-radius: 6px; font-family: inherit; }
        input { flex: 1; padding: 0.5rem; border: 1px solid #cbd5e1; border-radius: 6px; font-family: inherit; }
        .remove-btn { color: #ef4444; cursor: pointer; font-weight: 600; padding: 0.5rem; }
        .add-btn { display: block; width: 100%; padding: 0.75rem; background: #f1f5f9; color: #475569; border: 2px dashed #cbd5e1; border-radius: 8px; font-weight: 600; cursor: pointer; margin-top: 1rem; }
        .add-btn:hover { background: #e2e8f0; border-color: #94a3b8; }
        .submit-btn { display: block; width: 100%; padding: 1rem; background: #2563eb; color: white; border: none; border-radius: 6px; font-size: 1.1rem; font-weight: 600; cursor: pointer; margin-top: 2.5rem; transition: background 0.2s; }
        .submit-btn:hover { background: #1d4ed8; }
        .total-display { margin-top: 1.5rem; font-weight: 600; color: #64748b; text-align: right; }
    </style>
</head>
<body>
    <div class="container">
        <h1>ทำนายผลเลือกตั้ง 2566</h1>
        <form id="predictionForm" action="/c" method="get">
            <div id="rowsContainer">
                <div class="row">
                    <select name="party[]" required>
                        <option value="">เลือกพรรค...</option>
                        ${partyOptions}
                    </select>
                    <input type="number" name="seats[]" value="0" min="0" required placeholder="ที่นั่ง">
                    <span class="remove-btn" onclick="this.parentElement.remove(); updateOrder();">✕</span>
                </div>
            </div>
            <button type="button" class="add-btn" onclick="addRow()">+ เพิ่มพรรค</button>
            <div class="total-display">ที่นั่งรวม: <span id="totalSeats">0</span> / 500</div>
            
            <!-- Hidden input to store chosen order -->
            <input type="hidden" name="order" id="orderInput">
            
            <button type="submit" class="submit-btn" onclick="prepareSubmit(event)">ดูผลทำนายและแชร์</button>
        </form>
    </div>

    <script>
        const partyOptions = \`${partyOptions}\`;
        
        function addRow() {
            const container = document.getElementById('rowsContainer');
            const newRow = document.createElement('div');
            newRow.className = 'row';
            newRow.innerHTML = \`
                <select name="party[]" required>
                    <option value="">เลือกพรรค...</option>
                    \${partyOptions}
                </select>
                <input type="number" name="seats[]" value="0" min="0" required placeholder="ที่นั่ง">
                <span class="remove-btn" onclick="this.parentElement.remove(); updateOrder();">✕</span>
            \`;
            container.appendChild(newRow);
            updateOrder();
        }

        function updateOrder() {
            const rows = document.querySelectorAll('.row');
            let total = 0;
            rows.forEach(row => {
                const seats = parseInt(row.querySelector('input').value) || 0;
                total += seats;
            });
            document.getElementById('totalSeats').innerText = total;
        }

        document.getElementById('predictionForm').addEventListener('input', updateOrder);

        function prepareSubmit(e) {
            const rows = document.querySelectorAll('.row');
            const selectedParties = [];
            const orderList = [];
            let valid = true;

            rows.forEach(row => {
                const partyId = row.querySelector('select').value;
                const seats = row.querySelector('input').value;
                if (!partyId) return;

                if (selectedParties.includes(partyId)) {
                    alert('ไม่สามารถเลือกพรรคซ้ำได้');
                    valid = false;
                    e.preventDefault();
                    return;
                }
                selectedParties.push(partyId);
                orderList.push(partyId);
            });

            if (!valid) return;

            // Update order input
            document.getElementById('orderInput').value = orderList.join(',');
            
            // Rewrite names for specific party params
            // We want the final URL to look like /c?order=p1,p2&p1=100&p2=200
            // The browser will naturally send p1=100&p2=200 if we set the names correctly
            rows.forEach(row => {
                const select = row.querySelector('select');
                const input = row.querySelector('input');
                if (select.value) {
                    input.name = select.value;
                }
            });
        }
    </script>
</body>
</html>
  `;
    return new Response(html, { headers: { "Content-Type": "text/html;charset=UTF-8" } });
}

function processParams(url: URL): ChartData[] {
    const chartData: ChartData[] = [];
    const params = url.searchParams;
    const orderStr = params.get('order') || "";
    const order = orderStr ? orderStr.split(",") : [];
    let sum = 0;

    // Use user specified order
    for (const partyId of order) {
        const party = PARTIES.find(p => p.id === partyId);
        if (party) {
            const val = parseInt(params.get(party.id) || "0");
            if (val > 0) {
                sum += val;
                chartData.push({
                    label: party.name,
                    value: val,
                    color: party.color
                });
            }
        }
    }

    // Add any missing parties that were in params but not in order (fallback)
    for (const party of PARTIES) {
        if (!order.includes(party.id)) {
            const val = parseInt(params.get(party.id) || "0");
            if (val > 0) {
                sum += val;
                chartData.push({
                    label: party.name,
                    value: val,
                    color: party.color
                });
            }
        }
    }

    if (sum < 500) {
        chartData.push({
            label: "อื่นๆ / ยังไม่ตัดสินใจ",
            value: 500 - sum,
            color: "#E2E8F0"
        });
    }

    return chartData;
}

function renderChart(url: URL): Response {
    const chartData = processParams(url);

    if (chartData.length === 0) {
        return new Response("No data provided", { status: 400 });
    }

    const svg = renderParliamentaryChart(chartData);
    const description = chartData.map(d => `${d.label}: ${d.value}`).join(", ");
    const html = renderFullPage("ทำนายผลเลือกตั้ง 2566", svg, description, url.toString(), chartData);

    return new Response(html, { headers: { "Content-Type": "text/html;charset=UTF-8" } });
}

function renderOGImage(url: URL): Response {
    const chartData = processParams(url);

    if (chartData.length === 0) {
        return new Response("No data", { status: 400 });
    }

    let fontBase64 = "";
    if (thaiFont) {
        // Efficient way to convert Uint8Array to base64 in Worker
        const binString = Array.from(thaiFont, (byte) => String.fromCharCode(byte)).join("");
        fontBase64 = btoa(binString);
    }

    const svg = renderParliamentaryChart(chartData, true, fontBase64);

    const resvg = new Resvg(svg, {
        fitTo: {
            mode: 'width',
            value: 1200,
        },
        font: {
            fontBuffers: thaiFont ? [thaiFont] : [],
            defaultFontFamily: 'ThaiFont',
            sansSerifFamily: 'ThaiFont',
            loadSystemFonts: false,
        }
    });
    const pngData = resvg.render();
    const pngBuffer = pngData.asPng();

    return new Response(pngBuffer as any, {
        headers: {
            "Content-Type": "image/png"
        }
    });
}
