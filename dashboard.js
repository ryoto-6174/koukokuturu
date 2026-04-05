let chartInstance = null;
const ctrThreshold = 5; // CTRが5%未満なら改善必要と判定

const adsTable = document.getElementById("adsTable");
document.getElementById("addRowBtn").addEventListener("click", () => {
    const newRow = adsTable.insertRow();
    newRow.innerHTML = `
        <td><input type="text" placeholder="広告名"></td>
        <td><input type="number" placeholder="0"></td>
        <td><input type="number" placeholder="0"></td>
        <td class="ctrStatus"></td>
        <td class="suggestion"></td>
        <td class="gap"></td>

    `;
});

document.getElementById("removeRowBtn").addEventListener("click", () => {
    if (adsTable.rows.length > 2) { // ヘッダー行は残す
        adsTable.deleteRow(-1);
    }
});


// 過去データサンプル（広告ごとの日別データ）
const pastData = {
    "広告A": [
        { date: "2026-03-29", impressions: 900, clicks: 45 },
        { date: "2026-03-30", impressions: 950, clicks: 48 },
        { date: "2026-03-31", impressions: 1000, clicks: 50 }
    ],
    "広告B": [
        { date: "2026-03-29", impressions: 700, clicks: 30 },
        { date: "2026-03-30", impressions: 750, clicks: 35 },
        { date: "2026-03-31", impressions: 800, clicks: 40 }
    ]
};
document.getElementById("exportBtn").addEventListener("click", exportCSV);

document.getElementById("calculateBtn").addEventListener("click", function() {
    const table = document.getElementById("adsTable");
    const rows = table.querySelectorAll("tr");
    const labels = [];
    const latestCTR = [];
    const barColors = [];
    const lineDatasets = [];

    for (let i = 1; i < rows.length; i++) {
        const cells = rows[i].querySelectorAll("input, .ctrStatus");
        const name = cells[0].value || `広告${i}`;
        const impressions = Number(cells[1].value);
        const clicks = Number(cells[2].value);

        const statusCell = rows[i].querySelector(".ctrStatus") || document.createElement("td");

        if (!impressions || !clicks) {
            statusCell.textContent = "";
            continue;
        }

        // 最新CTR計算
        const ctr = (clicks / impressions) * 100;
        const target = Number(document.getElementById("targetCTR")?.value) || 5;
        const gap = ctr - target;

const gapCell = rows[i].querySelector(".gap");
if (gapCell) {
    gapCell.textContent = gap.toFixed(2) + "%";
    gapCell.style.color = gap < 0 ? "red" : "green";
}
        labels.push(name);
        latestCTR.push(parseFloat(ctr.toFixed(2)));
        let suggestion = "";

if (ctr < ctrThreshold) {
    if (impressions > 1000 && ctr < 3) {
        suggestion = "訴求・クリエイティブ改善";
    } else if (impressions < 500) {
        suggestion = "配信量不足 → ターゲティング拡張";
    } else {
        suggestion = "ABテスト実施";
    }
} else {
    suggestion = "現状維持 or 横展開";
}

        // 意思決定支援（赤/緑）
        if (ctr < ctrThreshold) {
            statusCell.textContent = "改善必要";
            statusCell.className = "ctrStatus ctrLow";
            barColors.push('rgba(255, 99, 132, 0.7)');
        } else {
            statusCell.textContent = "良好";
            statusCell.className = "ctrStatus ctrHigh";
            barColors.push('rgba(75, 192, 192, 0.7)');
        }
const suggestionCell = rows[i].querySelector(".suggestion");
if (suggestionCell) {
    suggestionCell.textContent = suggestion;
}

        // 過去CTR折れ線データ作成
        if (pastData[name]) {
            const pastCTR = pastData[name].map(d => ((d.clicks / d.impressions) * 100).toFixed(2));
            lineDatasets.push({
                label: `${name} 過去CTR`,
                data: pastCTR,
                borderColor: barColors[barColors.length - 1].replace('0.7', '1'),
                backgroundColor: 'transparent',
                type: 'line',
                tension: 0.2
            });
        }
    }

    renderChart(labels, latestCTR, barColors, lineDatasets);
    updateRanking(
        labels.map((name, i) => ({
            name: name,
            ctr: latestCTR[i]
        }))
    );
});

function renderChart(labels, barData, barColors, lineDatasets = []) {
    const ctx = document.getElementById('ctrChart').getContext('2d');

    if (chartInstance) chartInstance.destroy();

    chartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: '最新CTR (%)',
                    data: barData,
                    backgroundColor: barColors
                },
                ...lineDatasets
            ]
        },
        options: {
            responsive: true,
            scales: {
                y: { beginAtZero: true, max: 100 }
            }
        }
    });
}

function exportCSV() {
    const rows = document.querySelectorAll("#adsTable tr");

    // 👇 フォーマット変更
    let csv = "広告名,日付,表示回数,クリック数\n";

    const today = new Date().toISOString().split("T")[0];

    for (let i = 1; i < rows.length; i++) {
        const inputs = rows[i].querySelectorAll("input");

        const name = inputs[0]?.value || "";
        const impressions = inputs[1]?.value || 0;
        const clicks = inputs[2]?.value || 0;

        // 👇 履歴用として保存
        csv += `${name},${today},${impressions},${clicks}\n`;
    }

    downloadCSV(csv);
}

function downloadCSV(csv) {
    const bom = "\uFEFF";    
    const blob = new Blob([bom + csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = "ctr_analysis.csv";
    a.click();

    URL.revokeObjectURL(url);
}
let sortOrder = "desc";

document.getElementById("sortBtn").addEventListener("click", () => {
    const table = document.getElementById("adsTable");
    const rows = Array.from(table.rows).slice(1);

    rows.sort((a, b) => {
        const aInputs = a.querySelectorAll("input");
        const bInputs = b.querySelectorAll("input");

        const aImp = Number(aInputs[1].value) || 0;
        const aClick = Number(aInputs[2].value) || 0;
        const bImp = Number(bInputs[1].value) || 0;
        const bClick = Number(bInputs[2].value) || 0;

        const aCTR = aImp ? (aClick / aImp) * 100 : 0;
        const bCTR = bImp ? (bClick / bImp) * 100 : 0;

        return sortOrder === "desc" ? bCTR - aCTR : aCTR - bCTR;
    });

    rows.forEach(row => table.appendChild(row));

    sortOrder = sortOrder === "desc" ? "asc" : "desc";
});

document.getElementById("fileInput").addEventListener("change", function(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = function(e) {
        const text = e.target.result;

        // CSV処理
        if (file.name.endsWith(".csv")) {
            const lines = text.split("\n");
            const newData = {};

            for (let i = 1; i < lines.length; i++) {
                const [name, date, impressions, clicks] = lines[i].split(",");

                if (!name) continue;

                if (!newData[name]) {
                    newData[name] = [];
                }

                newData[name].push({
                    date: date,
                    impressions: Number(impressions),
                    clicks: Number(clicks)
                });
            }

            Object.assign(pastData, newData);
            alert("CSV読み込み完了");
        }
    };

    reader.readAsText(file);
});

function updateRanking(data) {
    const list = document.getElementById("rankingList");
    list.innerHTML = "";

    data
        .sort((a, b) => b.ctr - a.ctr)
        .forEach((item, index) => {
            const li = document.createElement("li");
            li.innerHTML = `
                <span class="rank">${index + 1}</span>
                ${item.name} - ${item.ctr.toFixed(2)}%
            `;
            list.appendChild(li);
        });
}