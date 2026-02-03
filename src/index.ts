import { PARTIES } from './parties_data';
import { renderParliamentaryChart, renderFullPage, ChartData } from './chart';
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import { fontData } from './assets/font_data';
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

            // Load bundled font
            try {
                const binString = atob(fontData);
                const bytes = new Uint8Array(binString.length);
                for (let i = 0; i < binString.length; i++) {
                    bytes[i] = binString.charCodeAt(i);
                }
                thaiFont = bytes;
                console.log(`Thai font loaded from bundle: ${thaiFont.length} bytes`);
            } catch (e) {
                console.error("Error decoding bundled font:", e);
            }
        })();
    }
    await wasmInitPromise;
}

export default {
    async fetch(request: Request, env: any, ctx: ExecutionContext): Promise<Response> {
        const url = new URL(request.url);
        const path = url.pathname;

        if (path === "/") {
            return renderHome();
        }

        if (path === "/c" || path === "/og") {
            const cleanupResponse = handleUrlCleanup(url);
            if (cleanupResponse) return cleanupResponse;

            if (path === "/c") {
                return renderChart(url);
            }

            if (path === "/og") {
                await ensureWasm();
                return renderOGImage(url);
            }
        }

        return new Response("Not Found", { status: 404 });
    },
};

function handleUrlCleanup(url: URL): Response | null {
    const params = url.searchParams;
    const orderStr = params.get('order') || "";
    const order = orderStr ? orderStr.split(",") : [];

    // Collect allowed parameters: 'order', 'theme', and any ID in 'order'
    const allowed = new Set(['order', 'theme', ...order]);
    let needsRedirect = false;
    const cleanParams = new URLSearchParams();

    for (const [key, value] of params.entries()) {
        if (allowed.has(key)) {
            cleanParams.append(key, value);
        } else {
            needsRedirect = true;
        }
    }

    if (needsRedirect) {
        const cleanUrl = new URL(url.pathname, url.origin);
        cleanUrl.search = cleanParams.toString();
        return Response.redirect(cleanUrl.toString(), 301);
    }

    return null;
}

function renderHome(): Response {
    const partyData = PARTIES.map(p => ({ id: p.id, text: `${p.number}. ${p.name}` }));

    const html = `
<!DOCTYPE html>
<html lang="th">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>สร้างคำทำนายเลือกตั้ง 2569 - Election Flare</title>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
    <style>
        body { font-family: 'Inter', system-ui, sans-serif; background: #f8fafc; margin: 0; padding: 1rem; display: flex; flex-direction: column; align-items: center; color: #1e293b; }
        .container { background: white; padding: 1.5rem; border-radius: 12px; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1); max-width: 650px; width: 100%; box-sizing: border-box; }
        h1 { margin-bottom: 2rem; text-align: center; font-size: 1.25rem; color: #0f172a; }
        .row { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; margin-bottom: 1rem; padding: 0.75rem; background: #f1f5f9; border-radius: 8px; position: relative; }
        
        /* Custom Searchable Select */
        .search-select { flex: 1 1 100%; position: relative; min-width: 0; }
        .search-input { width: 100%; padding: 0.75rem 0.5rem; border: 1px solid #cbd5e1; border-radius: 6px; font-family: inherit; box-sizing: border-box; font-size: 1rem; }
        .options-list { 
            position: absolute; top: 100%; left: 0; right: 0; background: white; 
            border: 1px solid #cbd5e1; border-radius: 6px; max-height: 250px; 
            overflow-y: auto; z-index: 10; display: none; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1);
        }
        .option-item { padding: 0.75rem; cursor: pointer; font-size: 1rem; border-bottom: 1px solid #f1f5f9; }
        .option-item:last-child { border-bottom: none; }
        .option-item:hover { background: #f1f5f9; }
        .option-item.selected { background: #e2e8f0; font-weight: 600; }
        
        input[type="number"] { flex: 1; padding: 0.75rem 0.5rem; border: 1px solid #cbd5e1; border-radius: 6px; font-family: inherit; font-size: 1.1rem; text-align: center; min-width: 0; }
        .remove-btn { color: #ef4444; cursor: pointer; font-weight: 600; padding: 0.75rem; font-size: 1.2rem; }
        .add-btn { display: block; width: 100%; padding: 1rem; background: #f1f5f9; color: #475569; border: 2px dashed #cbd5e1; border-radius: 8px; font-weight: 600; cursor: pointer; margin-top: 1rem; font-size: 1rem; }
        .add-btn:hover { background: #e2e8f0; border-color: #94a3b8; }
        .submit-btn { display: block; width: 100%; padding: 1.25rem; background: #2563eb; color: white; border: none; border-radius: 8px; font-size: 1.1rem; font-weight: 600; cursor: pointer; margin-top: 2.5rem; transition: background 0.2s; }
        .submit-btn:hover { background: #1d4ed8; }
        .total-display { margin-top: 1.5rem; font-weight: 600; color: #64748b; text-align: right; }

        @media (min-width: 640px) {
            body { padding: 2rem; }
            .container { padding: 2.5rem; }
            h1 { font-size: 1.5rem; }
            .search-select { flex: 2; }
            input[type="number"] { flex: 1; width: 80px; }
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>ทำนายผลเลือกตั้ง 2569</h1>
        <form id="predictionForm" action="/c" method="get">
            <div id="rowsContainer">
                <!-- Initial row will be added by JS -->
            </div>
            <button type="button" class="add-btn" onclick="addRow()">+ เพิ่มพรรค</button>
            <div class="total-display">ที่นั่งรวม: <span id="totalSeats">0</span> / 500</div>
            
            <input type="hidden" name="order" id="orderInput">
            <button type="submit" class="submit-btn" onclick="prepareSubmit(event)">ดูผลทำนายและแชร์</button>
        </form>
    </div>

    <script>
        const partyData = ${JSON.stringify(partyData)};
        
        function createSearchSelect(selectedId = "") {
            const container = document.createElement('div');
            container.className = 'search-select';
            
            const selectedParty = partyData.find(p => p.id === selectedId);
            const initialText = selectedParty ? selectedParty.text : "";
            
            container.innerHTML = \`
                <input type="text" class="search-input" placeholder="ค้นหาพรรค..." value="\${initialText}" required>
                <input type="hidden" class="value-input" value="\${selectedId}">
                <div class="options-list"></div>
            \`;
            
            const input = container.querySelector('.search-input');
            const hidden = container.querySelector('.value-input');
            const list = container.querySelector('.options-list');
            
            function filterOptions(query) {
                list.innerHTML = '';
                const filtered = partyData.filter(p => p.text.toLowerCase().includes(query.toLowerCase()));
                if (filtered.length === 0) {
                    list.style.display = 'none';
                    return;
                }
                filtered.forEach(p => {
                    const item = document.createElement('div');
                    item.className = 'option-item' + (p.id === hidden.value ? ' selected' : '');
                    item.innerText = p.text;
                    item.onclick = () => {
                        input.value = p.text;
                        hidden.value = p.id;
                        list.style.display = 'none';
                        updateOrder();
                    };
                    list.appendChild(item);
                });
                list.style.display = 'block';
            }
            
            input.onfocus = () => filterOptions(input.value);
            input.oninput = (e) => filterOptions(e.target.value);
            
            // Close list when clicking outside
            document.addEventListener('click', (e) => {
                if (!container.contains(e.target)) {
                    list.style.display = 'none';
                    // Revert if invalid text
                    const current = partyData.find(p => p.text === input.value);
                    if (!current) {
                        const previous = partyData.find(p => p.id === hidden.value);
                        input.value = previous ? previous.text : "";
                    }
                }
            });
            
            return container;
        }

        function addRow(selectedId = "") {
            const container = document.getElementById('rowsContainer');
            const newRow = document.createElement('div');
            newRow.className = 'row';
            
            const searchSelect = createSearchSelect(selectedId);
            newRow.appendChild(searchSelect);
            
            newRow.innerHTML += \`
                <input type="number" class="seats-input" inputmode="numeric" pattern="[0-9]*" value="0" min="0" required placeholder="ที่นั่ง">
                <span class="remove-btn" onclick="this.parentElement.remove(); updateOrder();">✕</span>
            \`;
            
            // If we innerHTML += we lose the searchSelect element, so let's do it properly
            const seatsInput = document.createElement('input');
            seatsInput.type = 'number';
            seatsInput.inputMode = 'numeric';
            seatsInput.pattern = '[0-9]*';
            seatsInput.className = 'seats-input';
            seatsInput.value = '0';
            seatsInput.min = '0';
            seatsInput.required = true;
            seatsInput.placeholder = 'ที่นั่ง';
            seatsInput.oninput = updateOrder;
            
            const removeBtn = document.createElement('span');
            removeBtn.className = 'remove-btn';
            removeBtn.innerText = '✕';
            removeBtn.onclick = () => { newRow.remove(); updateOrder(); };
            
            newRow.innerHTML = ''; // clear
            newRow.appendChild(searchSelect);
            newRow.appendChild(seatsInput);
            newRow.appendChild(removeBtn);
            
            container.appendChild(newRow);
            updateOrder();
        }

        function updateOrder() {
            const rows = document.querySelectorAll('.row');
            let total = 0;
            rows.forEach(row => {
                const seats = parseInt(row.querySelector('.seats-input').value) || 0;
                total += seats;
            });
            document.getElementById('totalSeats').innerText = total;
        }

        function prepareSubmit(e) {
            const rows = document.querySelectorAll('.row');
            const selectedParties = [];
            const orderList = [];
            let valid = true;

            rows.forEach(row => {
                const partyId = row.querySelector('.value-input').value;
                const seats = row.querySelector('.seats-input').value;
                if (!partyId) {
                    valid = false;
                    return;
                }

                if (selectedParties.includes(partyId)) {
                    alert('ไม่สามารถเลือกพรรคซ้ำได้');
                    valid = false;
                    e.preventDefault();
                    return;
                }
                selectedParties.push(partyId);
                orderList.push(partyId);
                
                // Set name for form submission
                row.querySelector('.seats-input').name = partyId;
            });

            if (!valid) {
                 if (selectedParties.length < rows.length) alert('กรุณาเลือกพรรคให้ครบทุกแถว');
                 e.preventDefault();
                 return;
            }

            document.getElementById('orderInput').value = orderList.join(',');
        }

        // Add initial row
        addRow();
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
    const html = renderFullPage("ทำนายผลเลือกตั้ง 2569", svg, description, url.toString(), chartData);

    return new Response(html, { headers: { "Content-Type": "text/html;charset=UTF-8" } });
}

function renderOGImage(url: URL): Response {
    const chartData = processParams(url);

    if (chartData.length === 0) {
        return new Response("No data", { status: 400 });
    }

    const svg = renderParliamentaryChart(chartData, true, fontData);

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
