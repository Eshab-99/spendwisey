// =========================================
// SPENDWISEY - SCRIPT (connected to backend API)
// =========================================

const API_URL = "http://localhost:5000/api/transactions";

// Select HTML elements
const transactionForm = document.getElementById("transactionForm");
const transactionList = document.getElementById("transactionList");
const formSubmitButton = transactionForm.querySelector('button[type="submit"]');

const totalBalance = document.getElementById("totalBalance");
const totalIncome = document.getElementById("totalIncome");
const totalExpenses = document.getElementById("totalExpenses");

// Reports elements
const topCategory = document.getElementById("topCategory");
const transactionCount = document.getElementById("transactionCount");
const savingsRate = document.getElementById("savingsRate");
const categoryReport = document.getElementById("categoryReport");
const reportMonth = document.getElementById("reportMonth");
const budgetStatus = document.getElementById("budgetStatus");

// Settings elements
const settingsForm = document.getElementById("settingsForm");
const userNameInput = document.getElementById("userName");
const monthlyBudgetInput = document.getElementById("monthlyBudget");
const clearDataButton = document.getElementById("clearData");

// Data for the logged-in user
let currentUserId = null;
let currentUserName = "";
let transactions = [];
let settings = { name: "", budget: 0 };

// When this has an id, the form edits that transaction
let editingId = null;

// =========================================
// API HELPERS
// =========================================

// Calls the backend with the Firebase token
async function apiRequest(url, options = {}) {
    const token = await window.getAuthToken();
    if (!token) throw new Error("Not logged in");

    const res = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + token,
            ...options.headers
        }
    });

    if (!res.ok) throw new Error("Request failed: " + res.status);

    // Some responses (like delete) may have no body
    const text = await res.text();
    return text ? JSON.parse(text) : null;
}

// Get all transactions from the backend
async function loadTransactions() {
    try {
        const data = await apiRequest(API_URL);

        const list = Array.isArray(data)
            ? data
            : (data && (data.transactions || data.data)) || [];

        transactions = list.map(function(t) {
            return {
                _id: t._id,
                title: t.title,
                amount: Number(t.amount),
                type: t.type,
                category: t.category,
                date: t.date ? String(t.date).slice(0, 10) : ""
            };
        });

        refreshAll();
    } catch (error) {
        console.error("Could not load transactions:", error);
        alert("Could not load your transactions. Is the backend running?");
    }
}

// =========================================
// HELPER FUNCTIONS
// =========================================

// Format numbers as Nepali currency
function formatCurrency(amount) {
    return "Rs. " + amount.toLocaleString("en-IN");
}

// Settings stay in the browser (each user has their own)
function saveSettings() {
    if (!currentUserId) return;
    localStorage.setItem("settings_" + currentUserId, JSON.stringify(settings));
}

// Prevent user-entered text from being treated as HTML
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, function(char) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        }[char];
    });
}

// Set text on an element only if it exists
function setText(id, text) {
    const element = document.getElementById(id);
    if (element) {
        element.textContent = text;
    }
}
// Budget helpers (each month has its own budget)
function currentMonthKey() {
    const now = new Date();
    return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
}

function getBudgets() {
    return settings.budgets || {};
}

function getTotalBudget() {
    return Object.values(getBudgets()).reduce(function(sum, amount) {
        return sum + amount;
    }, 0);
}

function monthName(key) {
    const parts = key.split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, 1).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric"
    });
}
// Put today's date in the date field
function setDefaultDate() {
    const dateInput = document.getElementById("date");
    dateInput.value = new Date().toISOString().split("T")[0];
}

// =========================================
// TRANSACTIONS
// =========================================

// Go back to "add" mode
function resetForm() {
    editingId = null;
    transactionForm.reset();
    setDefaultDate();
    formSubmitButton.textContent = "Add Transaction";

    const cancelButton = document.getElementById("cancelEdit");
    if (cancelButton) {
        cancelButton.remove();
    }
}

// Add or update a transaction
transactionForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const title = document.getElementById("title").value.trim();
    const amount = Number(document.getElementById("amount").value);
    const type = document.getElementById("type").value;
    const category = document.getElementById("category").value;
    const date = document.getElementById("date").value;

    if (!title || amount <= 0 || !date) {
        alert("Please enter valid transaction details.");
        return;
    }

    const data = {
        title: title,
        amount: amount,
        type: type,
        category: category,
        date: date
    };

    try {
        if (editingId) {
            await apiRequest(API_URL + "/" + editingId, {
                method: "PUT",
                body: JSON.stringify(data)
            });
        } else {
            await apiRequest(API_URL, {
                method: "POST",
                body: JSON.stringify(data)
            });
        }

        await loadTransactions();
        resetForm();
    } catch (error) {
        console.error("Could not save transaction:", error);
        alert("Could not save the transaction. Please try again.");
    }
});

// Display transactions in the table
function displayTransactions() {
    transactionList.innerHTML = "";

    transactions.forEach(function(transaction) {
        const row = document.createElement("tr");

        const amountClass = transaction.type === "income"
            ? "positive"
            : "negative";

        row.innerHTML = `
            <td>${escapeHTML(transaction.title)}</td>
            <td>${escapeHTML(transaction.category)}</td>
            <td>${escapeHTML(transaction.date)}</td>
            <td class="${amountClass}">
                ${transaction.type === "income" ? "+" : "-"}
                ${formatCurrency(transaction.amount)}
            </td>
            <td>
                <button class="edit-btn" data-id="${escapeHTML(transaction._id)}">
                    Edit
                </button>
                <button class="delete-btn" data-id="${escapeHTML(transaction._id)}">
                    Delete
                </button>
            </td>
        `;

        transactionList.appendChild(row);
    });
}

// Edit and Delete buttons
transactionList.addEventListener("click", async function(event) {
    const id = event.target.dataset.id;
    if (!id) return;

    // Delete
    if (event.target.classList.contains("delete-btn")) {
        if (!confirm("Delete this transaction?")) return;

        try {
            await apiRequest(API_URL + "/" + id, { method: "DELETE" });
            await loadTransactions();
        } catch (error) {
            console.error("Could not delete transaction:", error);
            alert("Could not delete the transaction. Please try again.");
        }
    }

    // Edit: fill the form with this transaction
    if (event.target.classList.contains("edit-btn")) {
        const transaction = transactions.find(function(t) {
            return t._id === id;
        });
        if (!transaction) return;

        editingId = id;

        document.getElementById("title").value = transaction.title;
        document.getElementById("amount").value = transaction.amount;
        document.getElementById("type").value = transaction.type;
        document.getElementById("category").value = transaction.category;
        document.getElementById("date").value = transaction.date;

        formSubmitButton.textContent = "Update Transaction";

        // Add a Cancel button once
        if (!document.getElementById("cancelEdit")) {
            const cancelButton = document.createElement("button");
            cancelButton.type = "button";
            cancelButton.id = "cancelEdit";
            cancelButton.textContent = "Cancel";
            cancelButton.addEventListener("click", resetForm);
            formSubmitButton.after(cancelButton);
        }

        document.getElementById("add-transaction").scrollIntoView({ behavior: "smooth" });
    }
});

// =========================================
// DASHBOARD
// =========================================

// Calculate income, expenses and balance
function updateDashboard() {
    let income = 0;
    let expenses = 0;

    transactions.forEach(function(transaction) {
        if (transaction.type === "income") {
            income += transaction.amount;
        } else {
            expenses += transaction.amount;
        }
    });

    const balance = income - expenses;

    totalIncome.textContent = formatCurrency(income);
    totalExpenses.textContent = formatCurrency(expenses);
    totalBalance.textContent = formatCurrency(balance);

    updateOverview();

    return { income: income, expenses: expenses, balance: balance };
}

// Financial Overview: only this month's income, expenses and savings
function updateOverview() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const currentMonth = now.getFullYear() + "-" + month; // e.g. 2026-11

    let monthIncome = 0;
    let monthExpenses = 0;

    transactions.forEach(function(transaction) {
        if (transaction.date.slice(0, 7) === currentMonth) {
            if (transaction.type === "income") {
                monthIncome += transaction.amount;
            } else {
                monthExpenses += transaction.amount;
            }
        }
    });

    setText("overviewIncome", formatCurrency(monthIncome));
    setText("overviewExpenses", formatCurrency(monthExpenses));
    setText("overviewSavings", formatCurrency(monthIncome - monthExpenses));

    updateBudgetCard(monthExpenses);
}

// Top card = all monthly budgets added. Overview = this month's budget.
function updateBudgetCard() {
    const budgets = getBudgets();
    const months = Object.keys(budgets);

    if (months.length === 0) {
        setText("totalBudgetCard", "Rs. 0");
        setText("totalBudgetNote", "Set it in Settings");
    } else {
        // Count only spending in the months that have a budget
        let spent = 0;

        transactions.forEach(function(transaction) {
            if (transaction.type !== "income" && transaction.date && budgets[transaction.date.slice(0, 7)]) {
                spent += transaction.amount;
            }
        });

        const total = getTotalBudget();
        const left = total - spent;

        setText("totalBudgetCard", formatCurrency(total));
        setText(
            "totalBudgetNote",
            months.length + (months.length === 1 ? " month" : " months") + " • " +
            (left >= 0
                ? formatCurrency(left) + " left"
                : formatCurrency(Math.abs(left)) + " over")
        );
    }

    setText("overviewBudget", formatCurrency(budgets[currentMonthKey()] || 0));
}

   
// Show the current month in the Financial Overview heading
function updateMonthLabel() {
    const label = document.querySelector("#overview .section-heading span");

    if (label) {
        label.textContent = new Date().toLocaleDateString("en-US", {
            month: "long",
            year: "numeric"
        });
    }
}

// =========================================
// REPORTS
// =========================================

function updateReports(totals) {
    // Total transactions
    transactionCount.textContent = transactions.length;

    // Which period the report covers
    if (reportMonth) {
        reportMonth.textContent = "All transactions";
    }

    // Savings rate
    if (totals.income > 0) {
        const rate = Math.round((totals.balance / totals.income) * 100);
        savingsRate.textContent = rate + "%";
    } else {
        savingsRate.textContent = "0%";
    }

    // Group expenses by category
    const categoryTotals = {};

    transactions.forEach(function(transaction) {
        if (transaction.type === "expense") {
            if (!categoryTotals[transaction.category]) {
                categoryTotals[transaction.category] = 0;
            }
            categoryTotals[transaction.category] += transaction.amount;
        }
    });

    // Sort categories from highest to lowest
    const sortedCategories = Object.entries(categoryTotals).sort(function(a, b) {
        return b[1] - a[1];
    });

    // No expenses yet
    if (sortedCategories.length === 0) {
        topCategory.textContent = "-";
        categoryReport.innerHTML = '<p class="empty-text">No expenses yet.</p>';
        updateBudgetStatus(totals.expenses);
        return;
    }

    // Highest spending category
    topCategory.textContent = sortedCategories[0][0];

    // Draw the bars
    categoryReport.innerHTML = "";

    sortedCategories.forEach(function(item) {
        const name = item[0];
        const amount = item[1];
        const percent = Math.round((amount / totals.expenses) * 100);

        const row = document.createElement("div");
        row.className = "category-row";

        row.innerHTML = `
            <div class="category-info">
                <span>${escapeHTML(name)}</span>
                <span>${formatCurrency(amount)} (${percent}%)</span>
            </div>
            <div class="bar">
                <div class="bar-fill" style="width: ${percent}%"></div>
            </div>
        `;

        categoryReport.appendChild(row);
    });

    updateBudgetStatus(totals.expenses);
}

// Show how much of the monthly budget is used
function updateBudgetStatus(expenses) {
    if (!budgetStatus) {
        return;
    }

    const budget = getTotalBudget();

    if (budget <= 0) {
        budgetStatus.textContent = "";
        return;
    }

    const percent = Math.round((expenses / budget) * 100);

    budgetStatus.textContent =
        "Budget used: " + formatCurrency(expenses) +
        " of " + formatCurrency(budget) +
        " (" + percent + "%)";

    budgetStatus.className = expenses > budget
        ? "negative"
        : "positive";
}

// =========================================
// SETTINGS
// =========================================

// Show the saved name in the top right corner
function applyUserName() {
    const profileName = document.querySelector(".profile span");
    const avatar = document.querySelector(".avatar");

    const name = settings.name || currentUserName || "User";

    if (profileName) {
        profileName.textContent = name;
    }

    if (avatar) {
        avatar.textContent = name.charAt(0).toUpperCase();
    }
}

// Fill the settings form with saved values
function loadSettingsForm() {
    userNameInput.value = settings.name || "";

    const monthInput = document.getElementById("budgetMonth");
    monthInput.value = currentMonthKey();
    monthlyBudgetInput.value = getBudgets()[monthInput.value] || "";

    showBudgetList();
}

// Show every saved month and its budget
function showBudgetList() {
    const list = document.getElementById("budgetList");
    list.innerHTML = "";

    const months = Object.keys(getBudgets()).sort().reverse();

    if (months.length === 0) {
        list.innerHTML = '<p class="empty-text">No budgets saved yet.</p>';
        return;
    }

    months.forEach(function(month) {
        const row = document.createElement("div");
        row.className = "budget-row";

        const name = document.createElement("span");
        name.textContent = monthName(month);

        const amount = document.createElement("strong");
        amount.textContent = formatCurrency(getBudgets()[month]);

        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "budget-remove";
        remove.textContent = "Remove";
        remove.dataset.month = month;

        row.appendChild(name);
        row.appendChild(amount);
        row.appendChild(remove);
        list.appendChild(row);
    });
}

// Remove a saved budget
document.getElementById("budgetList").addEventListener("click", function(event) {
    const month = event.target.dataset.month;
    if (!month) return;

    delete settings.budgets[month];
    saveSettings();
    loadSettingsForm();
    refreshAll();
});

// When the user picks another month, show that month's budget
document.getElementById("budgetMonth").addEventListener("change", function() {
    monthlyBudgetInput.value = getBudgets()[this.value] || "";
});

// Save settings
settingsForm.addEventListener("submit", function(event) {
    event.preventDefault();

    settings.name = userNameInput.value.trim();
        const month = document.getElementById("budgetMonth").value;
    const amount = Number(monthlyBudgetInput.value) || 0;

    if (!settings.budgets) settings.budgets = {};

    if (month) {
        if (amount > 0) {
            settings.budgets[month] = amount;
        } else {
            delete settings.budgets[month];
        }
    }

    saveSettings();
    applyUserName();
    refreshAll();
    showBudgetList();

    alert("Settings saved!");
});

// Clear all transactions (deletes them one by one in the backend)
clearDataButton.addEventListener("click", async function() {
    const sure = confirm("Delete all transactions? You cannot undo this.");
    if (!sure) return;

    try {
        await Promise.all(transactions.map(function(transaction) {
            return apiRequest(API_URL + "/" + transaction._id, { method: "DELETE" });
        }));

        await loadTransactions();
    } catch (error) {
        console.error("Could not clear transactions:", error);
        alert("Could not delete everything. Please try again.");
        await loadTransactions();
    }
});

// =========================================
// START
// =========================================

// Update everything on the page
function refreshAll() {
    displayTransactions();
    const totals = updateDashboard();
    updateReports(totals);

    if (window.updateInsights) {
        updateInsights(transactions, settings);
    }

    if (window.updateCharts) {
        updateCharts(transactions);
    }
}

// Load this user's saved settings
function loadUserSettings(uid) {
    settings = JSON.parse(localStorage.getItem("settings_" + uid)) || {
        name: "",
        budget: 0
    };

    if (!settings.budgets) {
        settings.budgets = {};

        if (settings.budget > 0) {
            settings.budgets[currentMonthKey()] = settings.budget;
        }
    }

    delete settings.budget;
}
// auth.js sends this event when someone logs in or logs out
window.addEventListener("userchange", function(event) {
    const user = event.detail;

    if (user) {
        currentUserId = user.uid;
        currentUserName = user.name;
        loadUserSettings(user.uid);

        loadSettingsForm();
        applyUserName();
        loadTransactions();
    } else {
        currentUserId = null;
        currentUserName = "";
        transactions = [];
        settings = { name: "", budget: 0 };

        resetForm();
        loadSettingsForm();
        applyUserName();
        refreshAll();
    }
});

// Run when the page loads
setDefaultDate();
updateMonthLabel();
refreshAll();
// =========================================
// SPENDWISEY - PROFILE SETTINGS
// Click the avatar or name to open it.
// - Change photo (saved in the browser, per user)
// - Change password (Firebase)
// - Send password reset email (Firebase)
// =========================================

(function () {
    const modal = document.getElementById("profileModal");
    if (!modal) return;

    const closeButton = document.getElementById("closeProfile");
    const largeAvatar = document.getElementById("profileAvatarLarge");
    const photoInput = document.getElementById("photoInput");
    const removePhotoButton = document.getElementById("removePhoto");
    const photoMessage = document.getElementById("photoMessage");
    const emailText = document.getElementById("profileEmail");

    const passwordForm = document.getElementById("passwordForm");
    const currentPasswordInput = document.getElementById("currentPassword");
    const newPasswordInput = document.getElementById("newPassword");
    const confirmPasswordInput = document.getElementById("confirmPassword");
    const passwordMessage = document.getElementById("passwordMessage");

    const resetBox = document.getElementById("resetBox");
    const sendResetButton = document.getElementById("sendResetBtn");
    const resetMessage = document.getElementById("resetMessage");
    const googleNote = document.getElementById("googleNote");

    // The logged-in user: { uid, name, email, hasPassword }
    let user = null;

    // -----------------------------------------
    // Helpers
    // -----------------------------------------

    function showMessage(element, text, isOk) {
        element.textContent = text;
        element.className = "profile-message" + (isOk ? " ok" : "");
    }

    function clearMessages() {
        showMessage(photoMessage, "", false);
        showMessage(passwordMessage, "", false);
        showMessage(resetMessage, "", false);
    }

    function photoKey() {
        return "photo_" + user.uid;
    }

    // -----------------------------------------
    // Photo
    // -----------------------------------------

    // Show the saved photo (or the first letter) in both avatars
    function applyPhoto() {
        const headerAvatar = document.querySelector(".profile .avatar");
        const photo = user ? localStorage.getItem(photoKey()) : null;

        [headerAvatar, largeAvatar].forEach(function (element) {
            if (!element) return;

            if (photo) {
                element.style.backgroundImage = 'url("' + photo + '")';
                element.classList.add("has-photo");
            } else {
                element.style.backgroundImage = "";
                element.classList.remove("has-photo");
            }
        });

        const name = user ? (user.name || "U") : "U";
        largeAvatar.textContent = name.charAt(0).toUpperCase();
    }

    photoInput.addEventListener("change", function () {
        const file = photoInput.files[0];
        if (!file || !user) return;

        if (!file.type.startsWith("image/")) {
            showMessage(photoMessage, "Please choose an image file.", false);
            photoInput.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            showMessage(photoMessage, "The image is too big. Choose one under 5 MB.", false);
            photoInput.value = "";
            return;
        }

        const reader = new FileReader();

        reader.onload = function () {
            const image = new Image();

            image.onload = function () {
                // Cut a centered square and shrink it to 200 x 200
                const size = 200;
                const canvas = document.createElement("canvas");
                canvas.width = size;
                canvas.height = size;

                const side = Math.min(image.width, image.height);
                const startX = (image.width - side) / 2;
                const startY = (image.height - side) / 2;

                canvas.getContext("2d").drawImage(
                    image, startX, startY, side, side, 0, 0, size, size
                );

                try {
                    localStorage.setItem(photoKey(), canvas.toDataURL("image/jpeg", 0.85));
                    applyPhoto();
                    showMessage(photoMessage, "Photo saved.", true);
                } catch (error) {
                    showMessage(photoMessage, "Could not save the photo. Please try again.", false);
                }

                photoInput.value = "";
            };

            image.onerror = function () {
                showMessage(photoMessage, "Could not read this image. Try another one.", false);
            };

            image.src = reader.result;
        };

        reader.readAsDataURL(file);
    });

    removePhotoButton.addEventListener("click", function () {
        if (!user) return;

        localStorage.removeItem(photoKey());
        applyPhoto();
        showMessage(photoMessage, "Photo removed.", true);
    });

    // -----------------------------------------
    // Change password
    // -----------------------------------------

    passwordForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const current = currentPasswordInput.value;
        const next = newPasswordInput.value;
        const confirm = confirmPasswordInput.value;

        if (!current || !next || !confirm) {
            showMessage(passwordMessage, "Please fill in all the fields.", false);
            return;
        }

        if (next.length < 6) {
            showMessage(passwordMessage, "The new password must be at least 6 characters.", false);
            return;
        }

        if (next !== confirm) {
            showMessage(passwordMessage, "The new passwords do not match.", false);
            return;
        }

        if (next === current) {
            showMessage(passwordMessage, "The new password must be different from the current one.", false);
            return;
        }

        try {
            await window.changeUserPassword(current, next);
            passwordForm.reset();
            showMessage(passwordMessage, "Password changed successfully.", true);
        } catch (error) {
            if (error.code === "auth/invalid-credential" || error.code === "auth/wrong-password") {
                showMessage(passwordMessage, "Your current password is wrong.", false);
            } else {
                showMessage(passwordMessage, window.authErrorMessage(error), false);
            }
        }
    });

    // -----------------------------------------
    // Forgot password (send reset email)
    // -----------------------------------------

    sendResetButton.addEventListener("click", async function () {
        if (!user) return;

        try {
            await window.sendResetEmail(user.email);
            showMessage(resetMessage, "Reset email sent to " + user.email + ". Check your inbox and spam folder.", true);
        } catch (error) {
            showMessage(resetMessage, window.authErrorMessage(error), false);
        }
    });

    // -----------------------------------------
    // Open and close
    // -----------------------------------------

    function openModal() {
        if (!user) return;

        emailText.textContent = user.email || "";
        passwordForm.reset();
        clearMessages();
        applyPhoto();

        // Google users have no password to change
        passwordForm.hidden = !user.hasPassword;
        resetBox.hidden = !user.hasPassword;
        googleNote.hidden = user.hasPassword;

        modal.hidden = false;
    }

    function closeModal() {
        modal.hidden = true;
    }

    // Click the avatar or the name in the top bar
    const headerAvatar = document.querySelector(".profile .avatar");
    const headerName = document.querySelector(".profile span");

    if (headerAvatar) headerAvatar.addEventListener("click", openModal);
    if (headerName) headerName.addEventListener("click", openModal);

    closeButton.addEventListener("click", closeModal);

    // Click on the dark background to close
    modal.addEventListener("click", function (event) {
        if (event.target === modal) closeModal();
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && !modal.hidden) closeModal();
    });

    // auth.js sends this event when someone logs in or logs out
    window.addEventListener("userchange", function (event) {
        user = event.detail;

        if (!user) {
            closeModal();
        }

        applyPhoto();
    });
})();