// =========================================
// SPENDWISEY - INCOME VS EXPENSES CHART
// Line chart of the last 6 months (uses Chart.js)
// =========================================

(function () {
    let chart = null;

    // Last N months, oldest first. Example: [{ key: "2026-06", label: "Jun" }, ...]
    function lastMonths(count) {
        const list = [];
        const now = new Date();

        for (let i = count - 1; i >= 0; i--) {
            const date = new Date(now.getFullYear(), now.getMonth() - i, 1);

            list.push({
                key: date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0"),
                label: date.toLocaleDateString("en-US", { month: "short" })
            });
        }

        return list;
    }

    // script.js calls this every time the data changes
    window.updateCharts = function (transactions) {
        const canvas = document.getElementById("monthlyChart");

        // Stop quietly if the canvas or Chart.js is missing
        if (!canvas || typeof Chart === "undefined") return;

        const months = lastMonths(6);
        const labels = months.map(function (m) { return m.label; });
        const income = months.map(function () { return 0; });
        const expenses = months.map(function () { return 0; });

        // Add each transaction to its month
        (transactions || []).forEach(function (t) {
            if (!t.date) return;

            const index = months.findIndex(function (m) {
                return m.key === t.date.slice(0, 7);
            });

            if (index === -1) return;

            if (t.type === "income") {
                income[index] += t.amount;
            } else {
                expenses[index] += t.amount;
            }
        });

        // Chart already exists: just update the numbers
        if (chart) {
            chart.data.labels = labels;
            chart.data.datasets[0].data = income;
            chart.data.datasets[1].data = expenses;
            chart.update();
            return;
        }

        // First time: create the chart
        chart = new Chart(canvas, {
            type: "line",
            data: {
                labels: labels,
                datasets: [
                    {
                        label: "Income",
                        data: income,
                        borderColor: "#2f7bff",
                        backgroundColor: "rgba(47, 123, 255, 0.10)",
                        pointBackgroundColor: "#2f7bff",
                        borderWidth: 3,
                        pointRadius: 4,
                        tension: 0.4,
                        fill: true
                    },
                    {
                        label: "Expenses",
                        data: expenses,
                        borderColor: "#f5683c",
                        backgroundColor: "rgba(245, 104, 60, 0.10)",
                        pointBackgroundColor: "#f5683c",
                        borderWidth: 3,
                        pointRadius: 4,
                        tension: 0.4,
                        fill: true
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: "index", intersect: false },
                plugins: {
                    legend: {
                        position: "top",
                        align: "start",
                        labels: { usePointStyle: true, boxWidth: 8 }
                    },
                    tooltip: {
                        callbacks: {
                            label: function (context) {
                                return context.dataset.label + ": Rs. " +
                                    Math.round(context.parsed.y).toLocaleString("en-IN");
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { display: false }
                    },
                    y: {
    min: 1000,
    max: 60000,
    grid: { color: "rgba(128, 128, 128, 0.15)" },
    ticks: {
        callback: function (value) {
            return "Rs. " + value.toLocaleString("en-IN");
        }
    }
}
                    
                }
            }
        });
    };
})();