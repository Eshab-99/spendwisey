// =========================================
// SPENDWISEY - MONTHLY COMPARISON & SUGGESTIONS
// No machine learning needed: just simple math and rules.
// =========================================

(function () {
    let selectedMonth = null;
    let lastTransactions = [];
    let lastSettings = { budget: 0 };

    // Simple tip for each category
    const tips = {
        Food: "Try cooking at home and plan your meals for the week.",
        Travel: "Try sharing rides or using public transport.",
        Shopping: "Wait 24 hours before buying things you don't really need.",
        Education: "Look for free courses and share books with friends.",
        Bills: "Check your bills for services you don't use.",
        Other: "Look at these purchases and find the ones you did not need."
    };

    // -----------------------------------------
    // Helpers
    // -----------------------------------------

    function money(amount) {
        return "Rs. " + Math.round(amount).toLocaleString("en-IN");
    }

    // Returns a key like "2026-11"
    function currentMonthKey() {
        const now = new Date();
        return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
    }

    // "2026-11" -> "2026-10"
    function previousMonthKey(key) {
        const parts = key.split("-").map(Number);
        const date = new Date(parts[0], parts[1] - 2, 1);
        return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
    }

    // "2026-11" -> "November 2026"
    function monthLabel(key) {
        const parts = key.split("-").map(Number);
        return new Date(parts[0], parts[1] - 1, 1).toLocaleDateString("en-US", {
            month: "long",
            year: "numeric"
        });
    }

    // Add up one month of transactions
    function totalsFor(transactions, key) {
        const result = { income: 0, expenses: 0, count: 0, byCategory: {} };

        transactions.forEach(function (t) {
            if (!t.date || t.date.slice(0, 7) !== key) return;

            result.count++;

            if (t.type === "income") {
                result.income += t.amount;
            } else {
                result.expenses += t.amount;
                result.byCategory[t.category] =
                    (result.byCategory[t.category] || 0) + t.amount;
            }
        });

        return result;
    }

    // All category names used in either month
    function allCategories(cur, prev) {
        const names = {};
        Object.keys(cur.byCategory).forEach(function (n) { names[n] = true; });
        Object.keys(prev.byCategory).forEach(function (n) { names[n] = true; });
        return Object.keys(names);
    }

    // -----------------------------------------
    // Month picker
    // -----------------------------------------

    function fillMonthPicker(transactions) {
        const picker = document.getElementById("insightMonth");

        const months = {};
        months[currentMonthKey()] = true;
        transactions.forEach(function (t) {
            if (t.date) months[t.date.slice(0, 7)] = true;
        });

        const keys = Object.keys(months).sort().reverse();

        if (!selectedMonth || !months[selectedMonth]) {
            selectedMonth = currentMonthKey();
        }

        picker.innerHTML = "";
        keys.forEach(function (key) {
            const option = document.createElement("option");
            option.value = key;
            option.textContent = monthLabel(key);
            option.selected = key === selectedMonth;
            picker.appendChild(option);
        });
    }

    // -----------------------------------------
    // Comparison boxes
    // -----------------------------------------

    function makeBox(title, value, valueClass) {
        const box = document.createElement("div");
        box.className = "compare-box";

        const label = document.createElement("p");
        label.textContent = title;

        const number = document.createElement("h3");
        number.textContent = value;
        if (valueClass) number.className = valueClass;

        box.appendChild(label);
        box.appendChild(number);
        return box;
    }

    function renderCompare(cur, prev, curKey, prevKey) {
        const container = document.getElementById("monthCompare");
        container.innerHTML = "";

        if (cur.expenses === 0 && prev.expenses === 0) {
            container.innerHTML = '<p class="empty-text">No expenses in these two months yet.</p>';
            return;
        }

        container.appendChild(makeBox(monthLabel(curKey), money(cur.expenses)));
        container.appendChild(makeBox(monthLabel(prevKey), money(prev.expenses)));

        const diff = cur.expenses - prev.expenses;
        let text;
        let cssClass = "";

        if (prev.expenses === 0) {
            text = "Nothing to compare yet";
        } else if (diff > 0) {
            const percent = Math.round((diff / prev.expenses) * 100);
            text = "+" + money(diff) + " (+" + percent + "%) more";
            cssClass = "negative";
        } else if (diff < 0) {
            const percent = Math.round((Math.abs(diff) / prev.expenses) * 100);
            text = "-" + money(Math.abs(diff)) + " (-" + percent + "%) less";
            cssClass = "positive";
        } else {
            text = "No change";
        }

        container.appendChild(makeBox("Difference", text, cssClass));
    }

    // -----------------------------------------
    // Category changes
    // -----------------------------------------

    function renderCategoryChanges(cur, prev) {
        const container = document.getElementById("categoryCompare");
        container.innerHTML = "";

        const names = allCategories(cur, prev);

        if (names.length === 0) {
            container.innerHTML = '<p class="empty-text">No category data yet.</p>';
            return;
        }

        const rows = names.map(function (name) {
            const now = cur.byCategory[name] || 0;
            const before = prev.byCategory[name] || 0;
            return { name: name, now: now, before: before, diff: now - before };
        });

        // Biggest increase first
        rows.sort(function (a, b) { return b.diff - a.diff; });

        const header = document.createElement("div");
        header.className = "category-compare-row category-compare-head";
        ["Category", "This month", "Last month", "Change"].forEach(function (title) {
            const span = document.createElement("span");
            span.textContent = title;
            header.appendChild(span);
        });
        container.appendChild(header);

        rows.forEach(function (row) {
            const line = document.createElement("div");
            line.className = "category-compare-row";

            let change;
            let cssClass = "";

            if (row.before === 0 && row.now > 0) {
                change = "New";
                cssClass = "negative";
            } else if (row.diff > 0) {
                change = "+" + money(row.diff);
                cssClass = "negative";
            } else if (row.diff < 0) {
                change = "-" + money(Math.abs(row.diff));
                cssClass = "positive";
            } else {
                change = "Same";
            }

            [row.name, money(row.now), money(row.before), change].forEach(function (value, index) {
                const span = document.createElement("span");
                span.textContent = value;
                if (index === 3 && cssClass) span.className = cssClass;
                line.appendChild(span);
            });

            container.appendChild(line);
        });
    }

    // -----------------------------------------
    // Suggestions (simple rules)
    // -----------------------------------------

    function buildSuggestions(cur, prev, budget) {
        const list = [];

        if (cur.expenses === 0) {
            list.push("No expenses in this month yet. Add some transactions to see suggestions.");
            return list;
        }

        const hasPrevious = prev.expenses > 0;
        const diff = cur.expenses - prev.expenses;
        let worst = null;
        let best = null;

        // 1. Overall comparison
        if (!hasPrevious) {
            list.push("There is no data from the month before, so we cannot compare yet. Keep adding your transactions.");
        } else if (diff > 0) {
            const percent = Math.round((diff / prev.expenses) * 100);
            list.push("You spent " + money(diff) + " more than last month (+" + percent + "%).");
        } else if (diff < 0) {
            list.push("Good job! You spent " + money(Math.abs(diff)) + " less than last month.");
        } else {
            list.push("You spent the same amount as last month.");
        }

        // 2. Category that grew the most and the one that dropped the most
        if (hasPrevious) {
            let worstDiff = 0;
            let bestDiff = 0;

            allCategories(cur, prev).forEach(function (name) {
                const d = (cur.byCategory[name] || 0) - (prev.byCategory[name] || 0);

                if (d > worstDiff) {
                    worstDiff = d;
                    worst = name;
                }
                if (d < bestDiff) {
                    bestDiff = d;
                    best = name;
                }
            });

            if (worst) {
                const before = prev.byCategory[worst] || 0;
                const growth = before > 0
                    ? "by " + money(worstDiff) + " (+" + Math.round((worstDiff / before) * 100) + "%)"
                    : "by " + money(worstDiff) + " (new this month)";

                list.push("Spending on " + worst + " went up " + growth + ". " + (tips[worst] || ""));
            }

            if (best) {
                list.push("Nice work on " + best + ". You spent " + money(Math.abs(bestDiff)) + " less there.");
            }
        }

        // 3. Biggest expense this month
        let topName = null;
        let topAmount = 0;
        Object.keys(cur.byCategory).forEach(function (name) {
            if (cur.byCategory[name] > topAmount) {
                topAmount = cur.byCategory[name];
                topName = name;
            }
        });

        if (topName) {
            const share = Math.round((topAmount / cur.expenses) * 100);
            let message = "Your biggest expense is " + topName + " (" + share + "% of your spending).";

            // Only add a tip here if we have not already given one above
            if (!worst && tips[topName]) {
                message += " " + tips[topName];
            }

            list.push(message);
        }

        // 4. Budget
        if (budget > 0) {
            const used = Math.round((cur.expenses / budget) * 100);

            if (cur.expenses > budget) {
                list.push("Warning: you are over your budget by " + money(cur.expenses - budget) + ".");
            } else if (used >= 80) {
                list.push("You have used " + used + "% of your monthly budget. Only " + money(budget - cur.expenses) + " is left.");
            } else {
                list.push("You are within your budget. " + money(budget - cur.expenses) + " is left.");
            }
        }

        // 5. Spending more than earning
        if (cur.income > 0 && cur.expenses > cur.income) {
            list.push("You spent more than you earned this month. Try to cut costs where you can.");
        }

        return list;
    }

    function renderSuggestions(list) {
        const container = document.getElementById("suggestionList");
        container.innerHTML = "";

        list.forEach(function (message) {
            const item = document.createElement("li");
            item.textContent = message;
            container.appendChild(item);
        });
    }

    // -----------------------------------------
    // Main
    // -----------------------------------------

    function render() {
        const curKey = selectedMonth;
        const prevKey = previousMonthKey(curKey);

        const cur = totalsFor(lastTransactions, curKey);
        const prev = totalsFor(lastTransactions, prevKey);

        renderCompare(cur, prev, curKey, prevKey);
        renderCategoryChanges(cur, prev);
       const budgets = lastSettings.budgets || {};
        renderSuggestions(buildSuggestions(cur, prev, budgets[curKey] || 0));
    }

    // script.js calls this every time the data changes
    window.updateInsights = function (transactions, settings) {
        if (!document.getElementById("insightMonth")) return;

        lastTransactions = transactions || [];
        lastSettings = settings || { budget: 0 };

        fillMonthPicker(lastTransactions);
        render();
    };

    // When the user picks another month
    const picker = document.getElementById("insightMonth");
    if (picker) {
        picker.addEventListener("change", function () {
            selectedMonth = picker.value;
            render();
        });
    }
})();