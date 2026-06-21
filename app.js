// Application State
let transactions = [];

// UI Elements
const transactionList = document.getElementById('transaction-list');
const expenseForm = document.getElementById('expense-form');
const totalBalanceEl = document.getElementById('total-balance');
const totalExpenseEl = document.getElementById('total-expense');
const totalIncomeEl = document.getElementById('total-income');
const dailyAllowanceEl = document.getElementById('daily-allowance');
const daysRemainingEl = document.getElementById('days-remaining');
const dailyRemainingEl = document.getElementById('daily-remaining');
const todayExpenseMetaEl = document.getElementById('today-expense-meta');
const transactionCountEl = document.getElementById('transaction-count');

// Chart Instance
let expenseChart;

// Helper: Get local YYYY-MM-DD string
function getLocalYYYYMMDD(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Helper: Normalize Date to Local Time (prevents timezone shifts)
function getLocalDate(dateInput) {
    if (!dateInput) return new Date();
    // Only manually parse if it's exactly YYYY-MM-DD to treat as local 00:00
    if (typeof dateInput === 'string' && dateInput.length === 10 && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
        const [year, month, day] = dateInput.split('-').map(Number);
        return new Date(year, month - 1, day);
    }
    // Otherwise let the browser parse it (handles ISO, timestamps, etc.)
    return new Date(dateInput);
}

// Categories configuration
const categories = {
    makan: { label: 'Makanan', icon: 'utensils', color: 'cat-makan' },
    transport: { label: 'Transport', icon: 'car', color: 'cat-transport' },
    belanja: { label: 'Belanja', icon: 'shopping-bag', color: 'cat-belanja' },
    hiburan: { label: 'Hiburan', icon: 'film', color: 'cat-hiburan' },
    lainnya: { label: 'Lainnya', icon: 'more-horizontal', color: 'cat-lainnya' }
};

// Theme Handling
function changeTheme(theme) {
    if (theme === 'default') {
        document.documentElement.removeAttribute('data-theme');
    } else {
        document.documentElement.setAttribute('data-theme', theme);
    }
    localStorage.setItem('app-theme', theme);
}

function initTheme() {
    const savedTheme = localStorage.getItem('app-theme') || 'default';
    const themeSelector = document.getElementById('theme-selector');
    if (themeSelector) themeSelector.value = savedTheme;
    changeTheme(savedTheme);
}

// Authentication
function getAppPin() {
    return localStorage.getItem('app-pin') || '123456';
}

function checkAuth() {
    const isLoggedIn = localStorage.getItem('isLoggedIn');
    if (isLoggedIn === 'true') {
        document.getElementById('login-screen').style.display = 'none';
        document.getElementById('app-container').style.display = 'block';
        return true;
    }
    return false;
}

function setupAuth() {
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const pinInput = document.getElementById('login-pin').value;
            if (pinInput === getAppPin()) {
                localStorage.setItem('isLoggedIn', 'true');
                document.getElementById('login-screen').style.opacity = '0';
                setTimeout(() => {
                    document.getElementById('login-screen').style.display = 'none';
                    document.getElementById('app-container').style.display = 'block';
                    initChart();
                    fetchData();
                }, 500);
            } else {
                const errorEl = document.getElementById('login-error');
                errorEl.style.display = 'block';
                setTimeout(() => { errorEl.style.display = 'none'; }, 3000);
            }
        });
    }
}

function logout() {
    if (confirm("Apakah Anda yakin ingin keluar?")) {
        localStorage.removeItem('isLoggedIn');
        location.reload();
    }
}

function changePin() {
    const currentPin = prompt("Masukkan PIN saat ini:");
    if (currentPin === null) return; // User cancelled
    
    if (currentPin !== getAppPin()) {
        alert("PIN saat ini salah!");
        return;
    }
    
    const newPin = prompt("Masukkan PIN baru (minimal 4 digit):");
    if (newPin === null) return;
    
    if (newPin.length < 4) {
        alert("PIN harus minimal 4 digit!");
        return;
    }
    
    const confirmPin = prompt("Konfirmasi PIN baru:");
    if (confirmPin !== newPin) {
        alert("Konfirmasi PIN tidak cocok!");
        return;
    }
    
    localStorage.setItem('app-pin', newPin);
    alert("PIN berhasil diubah!");
}

// Initialize App
async function init() {
    try {
        initTheme();
        setupAuth();
        
        if (checkAuth()) {
            initChart();
            await fetchData();
        }
        
        // Set default date to today (Local)
        const dateInput = document.getElementById('date');
        if (dateInput) dateInput.value = getLocalYYYYMMDD();

        const reportDateFilter = document.getElementById('report-date-filter');
        if (reportDateFilter) {
            reportDateFilter.value = getLocalYYYYMMDD();
            reportDateFilter.addEventListener('change', renderDailyReport);
        }
    } catch (error) {
        console.error('Initialization error:', error);
    }
}

// Fetch Data from Google Sheets
async function fetchData() {
    if (CONFIG.SCRIPT_URL === "MASUKKAN_URL_SCRIPT_DISINI") {
        console.warn("URL Script belum dikonfigurasi.");
        return;
    }

    try {
        transactionList.innerHTML = '<div style="text-align: center; padding: 2rem;">Menghubungkan ke Google Sheets...</div>';
        const response = await fetch(CONFIG.SCRIPT_URL);
        transactions = await response.json();
        updateUI();
    } catch (error) {
        console.error("Fetch error:", error);
        transactionList.innerHTML = '<div style="text-align: center; color: var(--danger); padding: 2rem;">Gagal memuat data dari Google. Pastikan URL Script benar.</div>';
    }
}

// Update UI
function updateUI() {
    try {
        renderTransactions();
        updateSummary();
        updateChart();
        renderDailyReport();
        renderMonthlyReport();
        if (window.lucide) lucide.createIcons();
    } catch (error) {
        console.error('UI Update error:', error);
    }
}

// Switch Sections
function showSection(sectionId) {
    // Hide all sections
    document.querySelectorAll('.page-section').forEach(section => {
        section.classList.remove('active');
    });

    // Remove active class from all nav items
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });

    // Show target section
    document.getElementById(sectionId).classList.add('active');

    // Add active class to clicked nav item
    const clickedItem = Array.from(document.querySelectorAll('.nav-item')).find(item => {
        return item.getAttribute('onclick').includes(sectionId);
    });
    if (clickedItem) clickedItem.classList.add('active');

    // Trigger report rendering
    if (sectionId === 'daily-report-section') renderDailyReport();
    if (sectionId === 'monthly-report-section') renderMonthlyReport();
}

// Render Daily Report
function renderDailyReport() {
    const reportEl = document.getElementById('daily-report');
    const dateFilter = document.getElementById('report-date-filter');
    if (!reportEl || !dateFilter) return;

    const selectedDate = dateFilter.value;
    const dateDisplay = selectedDate ? getLocalDate(selectedDate).toLocaleDateString('id-ID', { 
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' 
    }) : "";

    let html = "";

    // PART 1: Detailed View for Selected Date (Only if a date is selected)
    if (selectedDate) {
        const expenseTransactions = transactions.filter(t => {
            if (!t.date) return false;
            return getLocalYYYYMMDD(getLocalDate(t.date)) === selectedDate && t.type === 'expense';
        });

        if (expenseTransactions.length > 0) {
            const totalDayExpense = expenseTransactions.reduce((acc, t) => acc + Number(t.amount), 0);
            const catTotals = {};
            expenseTransactions.forEach(t => {
                catTotals[t.category] = (catTotals[t.category] || 0) + Number(t.amount);
            });

            html += `
                <div class="daily-summary-card" style="grid-template-columns: 1fr; margin-bottom: 2rem;">
                    <div class="summary-item" style="align-items: center; text-align: center;">
                        <span class="summary-label">Total Pengeluaran</span>
                        <span class="summary-value" style="color: var(--danger); font-size: 2.25rem; font-weight: 800;">
                            ${formatCurrency(totalDayExpense)}
                        </span>
                        <p style="font-size: 0.85rem; color: var(--text-muted); margin-top: 0.5rem;">${dateDisplay}</p>
                    </div>
                </div>

                <div class="section-title">Ringkasan per Kategori (${dateDisplay})</div>
                <div class="category-summary-list" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 1rem; margin-bottom: 2.5rem;">
                    ${Object.keys(catTotals).map(catKey => {
                        const cat = categories[catKey] || categories.lainnya;
                        return `
                            <div class="card" style="padding: 1rem; display: flex; align-items: center; gap: 1rem; background: rgba(255,255,255,0.03);">
                                <div class="category-icon ${cat.color}" style="width: 32px; height: 32px; font-size: 0.8rem;">
                                    <i data-lucide="${cat.icon}"></i>
                                </div>
                                <div>
                                    <div style="font-size: 0.75rem; color: var(--text-muted);">${cat.label}</div>
                                    <div style="font-weight: 600; color: var(--danger);">${formatCurrency(catTotals[catKey])}</div>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>

                <div class="section-title">Daftar Rincian Pengeluaran</div>
                <div class="report-table-wrapper" style="overflow-x: auto; background: var(--card-bg); border-radius: 12px; border: 1px solid var(--border-color); margin-bottom: 3rem;">
                    <table class="report-table" style="width: 100%; border-collapse: collapse; text-align: left;">
                        <thead>
                            <tr style="background: rgba(255,255,255,0.05);">
                                <th style="padding: 1rem; font-size: 0.85rem; color: var(--text-muted); font-weight: 500;">Tanggal/Waktu</th>
                                <th style="padding: 1rem; font-size: 0.85rem; color: var(--text-muted); font-weight: 500;">Kategori</th>
                                <th style="padding: 1rem; font-size: 0.85rem; color: var(--text-muted); font-weight: 500;">Keterangan</th>
                                <th style="padding: 1rem; font-size: 0.85rem; color: var(--text-muted); font-weight: 500; text-align: right;">Nominal</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${expenseTransactions.map(t => {
                                const cat = categories[t.category] || categories.lainnya;
                                const tDate = getLocalDate(t.date);
                                return `
                                    <tr style="border-top: 1px solid var(--border-color);">
                                        <td style="padding: 1rem; font-size: 0.9rem;">
                                            ${tDate.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit' })} 
                                            <span style="color: var(--text-muted); font-size: 0.8rem;">${tDate.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                                        </td>
                                        <td style="padding: 1rem;">
                                            <span class="badge ${cat.color}" style="font-size: 0.75rem; padding: 0.2rem 0.6rem; border-radius: 4px;">${cat.label}</span>
                                        </td>
                                        <td style="padding: 1rem; font-size: 0.9rem; font-weight: 500;">${t.title}</td>
                                        <td style="padding: 1rem; text-align: right; font-weight: 700; color: var(--danger);">
                                            ${formatCurrency(t.amount)}
                                        </td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        } else {
            html += `
                <div style="text-align: center; padding: 2rem; color: var(--text-muted); background: rgba(255,255,255,0.02); border-radius: 12px; margin-bottom: 3rem;">
                    <p>Tidak ada rincian pengeluaran untuk tanggal ${dateDisplay}.</p>
                </div>
            `;
        }
    }

    // PART 2: Monthly Daily Recap (Always Shown)
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const dailyTotals = {};
    
    transactions.forEach(t => {
        const d = getLocalDate(t.date);
        if (d.getMonth() === currentMonth && d.getFullYear() === currentYear && t.type === 'expense') {
            const day = d.getDate();
            dailyTotals[day] = (dailyTotals[day] || 0) + Number(t.amount);
        }
    });

    const monthNameDisplay = now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

    const currentDay = now.getDate();
    const totalMonthExpense = Object.values(dailyTotals).reduce((sum, val) => sum + val, 0);
    const avgDailyExpense = totalMonthExpense / currentDay;

    html += `
        <div class="section-title" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem;">
            <span>Rekap Harian - ${monthNameDisplay}</span>
            <div style="font-size: 0.9rem; background: rgba(255,255,255,0.05); padding: 0.4rem 0.8rem; border-radius: 20px; color: var(--text-muted); font-weight: normal;">
                Rata-rata: <span style="color: var(--danger); font-weight: 600;">${formatCurrency(avgDailyExpense)}</span> / hari
            </div>
        </div>
        <div class="report-table-wrapper" style="overflow-x: auto; background: var(--card-bg); border-radius: 12px; border: 1px solid var(--border-color); margin-bottom: 2rem;">
            <table class="report-table" style="width: 100%; border-collapse: collapse; text-align: left;">
                <thead>
                    <tr style="background: rgba(255,255,255,0.05);">
                        <th style="padding: 1rem; font-size: 0.85rem; color: var(--text-muted); font-weight: 500;">Tanggal</th>
                        <th style="padding: 1rem; font-size: 0.85rem; color: var(--text-muted); font-weight: 500; text-align: right;">Total Pengeluaran</th>
                    </tr>
                </thead>
                <tbody>
                    ${Array.from({ length: new Date(currentYear, currentMonth + 1, 0).getDate() }, (_, i) => i + 1)
                        .reverse()
                        .map(day => {
                            const total = dailyTotals[day] || 0;
                            if (total === 0) return ''; 
                            return `
                                <tr style="border-top: 1px solid var(--border-color); cursor: pointer;" onclick="document.getElementById('report-date-filter').value = '${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}'; renderDailyReport();">
                                    <td style="padding: 1rem; font-size: 0.9rem; font-weight: 500;">
                                        ${day} ${monthNameDisplay}
                                    </td>
                                    <td style="padding: 1rem; text-align: right; font-weight: 700; color: var(--danger);">
                                        ${formatCurrency(total)}
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                </tbody>
            </table>
        </div>
    `;

    reportEl.innerHTML = html;
    if (window.lucide) lucide.createIcons();
}

// Render Monthly Report
function renderMonthlyReport() {
    const reportEl = document.getElementById('monthly-report');
    if (!reportEl) return;

    const monthlyData = {};

    transactions.forEach(t => {
        const date = getLocalDate(t.date);
        const monthKey = `${date.getFullYear()}-${date.getMonth()}`;
        
        if (!monthlyData[monthKey]) {
            monthlyData[monthKey] = {
                monthName: date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
                income: 0,
                expense: 0,
                timestamp: date.getTime()
            };
        }

        if (t.type === 'income') {
            monthlyData[monthKey].income += Number(t.amount);
        } else {
            monthlyData[monthKey].expense += Number(t.amount);
        }
    });

    const sortedMonths = Object.values(monthlyData).sort((a, b) => b.timestamp - a.timestamp);

    if (sortedMonths.length === 0) {
        reportEl.innerHTML = '<p style="text-align: center; color: var(--text-muted);">Belum ada data bulanan.</p>';
        return;
    }

    reportEl.innerHTML = `
        <table class="report-table">
            <thead>
                <tr>
                    <th>Bulan</th>
                    <th>Pemasukan</th>
                    <th>Pengeluaran</th>
                    <th>Selisih</th>
                </tr>
            </thead>
            <tbody>
                ${sortedMonths.map(m => {
                    const diff = m.income - m.expense;
                    const diffColor = diff >= 0 ? 'var(--success)' : 'var(--danger)';
                    return `
                        <tr>
                            <td class="month-name">${m.monthName}</td>
                            <td style="color: var(--success);">+ ${formatCurrency(m.income)}</td>
                            <td style="color: var(--danger);">- ${formatCurrency(m.expense)}</td>
                            <td class="report-diff" style="color: ${diffColor};">${formatCurrency(diff)}</td>
                        </tr>
                    `;
                }).join('')}
            </tbody>
        </table>
    `;
}

// Format Currency
function formatCurrency(amount) {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }).format(amount);
}

// Update Totals
function updateSummary() {
    const totalIncome = transactions.filter(t => t.type === 'income').reduce((acc, item) => acc + Number(item.amount), 0);
    const totalExpense = transactions.filter(t => t.type === 'expense').reduce((acc, item) => acc + Number(item.amount), 0);
    
    if (totalIncomeEl) totalIncomeEl.innerText = formatCurrency(totalIncome);
    if (totalExpenseEl) totalExpenseEl.innerText = formatCurrency(totalExpense);
    
    const balance = totalIncome - totalExpense;
    if (totalBalanceEl) totalBalanceEl.innerText = formatCurrency(balance); 
    if (transactionCountEl) transactionCountEl.innerText = `${transactions.length} transaksi`;

    // Calculate Daily Allowance
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let targetDate = new Date(today.getFullYear(), today.getMonth(), 25);
    if (today.getDate() >= 25) {
        targetDate = new Date(today.getFullYear(), today.getMonth() + 1, 25);
    }
    const timeDiff = targetDate.getTime() - today.getTime();
    const daysLeft = Math.round(timeDiff / (1000 * 3600 * 24)) || 1;
    
    // Calculate Today's Expense first
    const todayStr = getLocalYYYYMMDD();
    const todayExpense = transactions
        .filter(t => t.type === 'expense' && getLocalYYYYMMDD(getLocalDate(t.date)) === todayStr)
        .reduce((acc, item) => acc + Number(item.amount), 0);

    // Calculate allowance based on balance before today's expenses
    const balanceBeforeToday = balance + todayExpense;
    const allowance = balanceBeforeToday > 0 ? Math.floor(balanceBeforeToday / daysLeft) : 0;
    
    if (dailyAllowanceEl) dailyAllowanceEl.innerText = formatCurrency(allowance);
    if (daysRemainingEl) daysRemainingEl.innerText = `${daysLeft} hari lagi hingga tgl 25`;

    const dailyRemaining = allowance - todayExpense;
    
    if (dailyRemainingEl) {
        dailyRemainingEl.innerText = formatCurrency(dailyRemaining);
        dailyRemainingEl.style.color = dailyRemaining >= 0 ? 'var(--success)' : 'var(--danger)';
    }
    if (todayExpenseMetaEl) {
        todayExpenseMetaEl.innerText = `Terpakai Hari Ini: ${formatCurrency(todayExpense)}`;
    }
}

// Pagination & Edit State
let currentPage = 1;
const itemsPerPage = 10;
let editingId = null;

// Render Transactions
function renderTransactions(resetPage = false) {
    if (resetPage) currentPage = 1;
    const paginationControls = document.getElementById('pagination-controls');

    if (transactions.length === 0) {
        transactionList.innerHTML = `
            <div style="text-align: center; padding: 3rem; color: var(--text-muted);">
                <i data-lucide="inbox" style="width: 48px; height: 48px; margin-bottom: 1rem; opacity: 0.5;"></i>
                <p>Belum ada data. Tambahkan transaksi pertama Anda!</p>
            </div>
        `;
        if (paginationControls) paginationControls.innerHTML = '';
        if (window.lucide) lucide.createIcons();
        return;
    }

    const sortOptionEl = document.getElementById('sort-transactions');
    const sortOption = sortOptionEl ? sortOptionEl.value : 'date-desc';

    const searchInputEl = document.getElementById('search-transactions');
    const searchQuery = searchInputEl ? searchInputEl.value.toLowerCase() : '';

    let filteredTransactions = transactions.filter(t => {
        if (!searchQuery) return true;
        const cat = categories[t.category] ? categories[t.category].label.toLowerCase() : '';
        return t.title.toLowerCase().includes(searchQuery) || cat.includes(searchQuery);
    });

    let sortedTransactions = [...filteredTransactions];

    sortedTransactions.sort((a, b) => {
        if (sortOption === 'date-desc') {
            return getLocalDate(b.date).getTime() - getLocalDate(a.date).getTime();
        } else if (sortOption === 'date-asc') {
            return getLocalDate(a.date).getTime() - getLocalDate(b.date).getTime();
        } else if (sortOption === 'amount-desc') {
            return Number(b.amount) - Number(a.amount);
        } else if (sortOption === 'amount-asc') {
            return Number(a.amount) - Number(b.amount);
        }
        return 0;
    });

    const totalItems = sortedTransactions.length;
    const totalPages = Math.ceil(totalItems / itemsPerPage);
    if (currentPage > totalPages && totalPages > 0) currentPage = totalPages;

    const startIndex = (currentPage - 1) * itemsPerPage;
    const paginatedTransactions = sortedTransactions.slice(startIndex, startIndex + itemsPerPage);

    transactionList.innerHTML = paginatedTransactions.map(t => {
        const cat = categories[t.category] || categories.lainnya;
        const isIncome = t.type === 'income';
        const sign = isIncome ? '+' : '-';
        const colorClass = isIncome ? 'var(--success)' : 'var(--danger)';
        
        return `
            <div class="transaction-item">
                <div class="transaction-info">
                    <div class="category-icon ${cat.color}">
                        <i data-lucide="${isIncome ? 'arrow-down-left' : cat.icon}"></i>
                    </div>
                    <div class="item-details">
                        <h4>${t.title}</h4>
                        <p>${getLocalDate(t.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })} • ${isIncome ? 'Pemasukan' : cat.label}</p>
                    </div>
                </div>
                <div class="transaction-amount">
                    <span style="color: ${colorClass};">${sign} ${formatCurrency(t.amount)}</span>
                    <div style="display: flex; gap: 0.25rem;">
                        <button class="btn-delete" onclick="editTransaction('${t.id}')" style="color: var(--secondary);">
                            <i data-lucide="edit-2" style="width: 18px; height: 18px;"></i>
                        </button>
                        <button class="btn-delete" onclick="deleteTransaction('${t.id}')">
                            <i data-lucide="trash-2" style="width: 18px; height: 18px;"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    renderPaginationControls(totalPages);
    if (window.lucide) lucide.createIcons();
}

function renderPaginationControls(totalPages) {
    const container = document.getElementById('pagination-controls');
    if (!container) return;
    
    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = `
        <button class="btn-page" onclick="changePage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''} style="padding: 0.5rem 1rem; border-radius: 8px; border: 1px solid var(--surface-border); background: ${currentPage === 1 ? 'rgba(255,255,255,0.05)' : 'var(--surface-color)'}; color: ${currentPage === 1 ? 'var(--text-muted)' : 'var(--text-main)'}; cursor: ${currentPage === 1 ? 'not-allowed' : 'pointer'};">
            &laquo; Prev
        </button>
        <span style="font-size: 0.9rem; color: var(--text-muted); font-weight: 500;">Halaman ${currentPage} dari ${totalPages}</span>
        <button class="btn-page" onclick="changePage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''} style="padding: 0.5rem 1rem; border-radius: 8px; border: 1px solid var(--surface-border); background: ${currentPage === totalPages ? 'rgba(255,255,255,0.05)' : 'var(--surface-color)'}; color: ${currentPage === totalPages ? 'var(--text-muted)' : 'var(--text-main)'}; cursor: ${currentPage === totalPages ? 'not-allowed' : 'pointer'};">
            Next &raquo;
        </button>
    `;
}

function changePage(page) {
    currentPage = page;
    renderTransactions();
    const historySection = document.getElementById('history-section');
    if (historySection) historySection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Add or Edit Transaction
expenseForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const title = document.getElementById('title').value;
    const type = document.getElementById('type').value;
    const amount = Number(document.getElementById('amount').value);
    const category = document.getElementById('category').value;
    const date = document.getElementById('date').value;

    const submitBtn = expenseForm.querySelector('button');
    const originalText = submitBtn.innerText;
    submitBtn.innerText = "Menyimpan...";
    submitBtn.disabled = true;

    try {
        if (editingId) {
            // Delete old locally
            transactions = transactions.filter(t => t.id !== editingId);
            const updatedTransaction = { action: 'add', id: editingId, title, type, amount, category, date };
            transactions.unshift(updatedTransaction);
            
            sendOrQueue({ action: 'delete', id: editingId });
            sendOrQueue(updatedTransaction);
            
            editingId = null;
            submitBtn.innerHTML = "Catat Sekarang";
        } else {
            // Add flow
            const newTransaction = {
                action: 'add',
                id: Math.random().toString(36).substr(2, 9),
                title, type, amount, category, date
            };
            transactions.unshift(newTransaction);
            sendOrQueue(newTransaction);
        }
        
        expenseForm.reset();
        document.getElementById('date').value = getLocalYYYYMMDD();
        updateUI(); // Optimistic update immediately
    } catch (error) {
        console.error("Error saving transaction: ", error);
        alert("Gagal memproses transaksi.");
    } finally {
        if (!editingId) submitBtn.innerText = originalText;
        submitBtn.disabled = false;
    }
});

// Edit Transaction Function
function editTransaction(id) {
    const t = transactions.find(tx => tx.id === id);
    if (!t) return;

    editingId = id;
    document.getElementById('title').value = t.title;
    document.getElementById('type').value = t.type;
    document.getElementById('amount').value = t.amount;
    document.getElementById('category').value = t.category;
    document.getElementById('date').value = getLocalDate(t.date).toISOString().split('T')[0];

    const submitBtn = expenseForm.querySelector('button');
    submitBtn.innerHTML = "Simpan Perubahan";

    // Scroll to dashboard (where form is) and activate tab
    showSection('dashboard-section');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Delete Transaction
async function deleteTransaction(id) {
    if (!confirm('Hapus transaksi ini?')) return;
    
    // Optimistic delete locally
    transactions = transactions.filter(t => t.id !== id);
    updateUI();
    
    sendOrQueue({ action: 'delete', id: id });
}

// --- Offline Sync Queue ---
function getQueue() {
    return JSON.parse(localStorage.getItem('syncQueue') || '[]');
}

function saveQueue(queue) {
    localStorage.setItem('syncQueue', JSON.stringify(queue));
    updateSyncUI();
}

async function sendOrQueue(transactionData) {
    if (navigator.onLine) {
        try {
            await fetch(CONFIG.SCRIPT_URL, {
                method: 'POST', mode: 'no-cors',
                body: JSON.stringify(transactionData)
            });
            syncOfflineData(); // Try to sync any remaining queue if online
        } catch (e) {
            console.error("Fetch failed, queueing", e);
            const queue = getQueue();
            queue.push(transactionData);
            saveQueue(queue);
        }
    } else {
        const queue = getQueue();
        queue.push(transactionData);
        saveQueue(queue);
    }
}

async function syncOfflineData() {
    if (!navigator.onLine) return;
    
    const queue = getQueue();
    if (queue.length === 0) {
        updateSyncUI();
        return;
    }
    
    const syncIndicator = document.getElementById('sync-indicator');
    if (syncIndicator) {
        syncIndicator.className = 'sync-indicator-mini syncing';
        syncIndicator.innerHTML = '<div class="sync-dot"></div> Sinkronisasi...';
    }

    try {
        for (const item of queue) {
            await fetch(CONFIG.SCRIPT_URL, {
                method: 'POST', mode: 'no-cors',
                body: JSON.stringify(item)
            });
        }
        saveQueue([]); // Clear queue after success
        await fetchData(); // Get fresh data
    } catch (error) {
        console.error("Sync failed, keeping in queue", error);
    }
    updateSyncUI();
}

function updateSyncUI() {
    const syncIndicator = document.getElementById('sync-indicator');
    if (!syncIndicator) return;
    
    const queue = getQueue();
    if (!navigator.onLine) {
        syncIndicator.className = 'sync-indicator-mini';
        syncIndicator.innerHTML = `<div class="sync-dot" style="background: var(--danger); box-shadow: 0 0 10px var(--danger);"></div> Offline (${queue.length} tertunda)`;
    } else if (queue.length > 0) {
        syncIndicator.className = 'sync-indicator-mini';
        syncIndicator.innerHTML = `<div class="sync-dot" style="background: var(--secondary);"></div> ${queue.length} tertunda (klik sync)`;
        syncIndicator.style.cursor = 'pointer';
        syncIndicator.onclick = syncOfflineData;
    } else {
        syncIndicator.className = 'sync-indicator-mini online';
        syncIndicator.innerHTML = '<div class="sync-dot"></div> Tersinkronisasi';
        syncIndicator.onclick = null;
        syncIndicator.style.cursor = 'default';
    }
}

window.addEventListener('online', () => { updateSyncUI(); syncOfflineData(); });
window.addEventListener('offline', updateSyncUI);
document.addEventListener('DOMContentLoaded', updateSyncUI);
// --------------------------


// Chart.js Integration
function initChart() {
    const canvas = document.getElementById('expenseChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    expenseChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: Object.values(categories).map(c => c.label),
            datasets: [{
                data: [0, 0, 0, 0, 0],
                backgroundColor: ['#f59e0b', '#10b981', '#ec4899', '#8b5cf6', '#64748b'],
                borderWidth: 0,
                hoverOffset: 10
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { 
                    display: true,
                    position: 'bottom',
                    labels: {
                        color: '#94a3b8',
                        usePointStyle: true,
                        pointStyle: 'circle',
                        padding: 15,
                        font: {
                            family: 'Outfit',
                            size: 11
                        }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: (context) => ` ${context.label}: ${formatCurrency(context.raw)}`
                    }
                }
            },
            cutout: '70%'
        }
    });
}

function updateChart() {
    if (!expenseChart) return;
    const totals = { makan: 0, transport: 0, belanja: 0, hiburan: 0, lainnya: 0 };
    let totalExpense = 0;

    transactions.forEach(t => {
        if (t.type === 'expense') {
            const amount = Number(t.amount);
            if (totals[t.category] !== undefined) totals[t.category] += amount;
            else totals.lainnya += amount;
            totalExpense += amount;
        }
    });

    const labelsWithPercent = Object.keys(totals).map(key => {
        const cat = categories[key] || categories.lainnya;
        const amount = totals[key];
        const percent = totalExpense > 0 ? ((amount / totalExpense) * 100).toFixed(1) : 0;
        return `${cat.label} (${percent}%)`;
    });

    expenseChart.data.labels = labelsWithPercent;
    expenseChart.data.datasets[0].data = Object.keys(totals).map(key => totals[key]);
    expenseChart.update();
}

// Swipe Gestures for Tab Navigation
let touchStartX = null;
let touchEndX = null;
const SWIPE_THRESHOLD = 50;

const sectionOrder = [
    'dashboard-section',
    'history-section',
    'daily-report-section',
    'monthly-report-section'
];

function handleSwipe() {
    if (touchStartX === null || touchEndX === null) return;
    const swipeDistance = touchEndX - touchStartX;
    if (Math.abs(swipeDistance) < SWIPE_THRESHOLD) return;

    let currentIndex = -1;
    for (let i = 0; i < sectionOrder.length; i++) {
        const el = document.getElementById(sectionOrder[i]);
        if (el && el.classList.contains('active')) {
            currentIndex = i;
            break;
        }
    }

    if (currentIndex === -1) return;

    if (swipeDistance < 0) {
        // Swipe Left -> Next Tab
        if (currentIndex < sectionOrder.length - 1) {
            showSection(sectionOrder[currentIndex + 1]);
        }
    } else {
        // Swipe Right -> Prev Tab
        if (currentIndex > 0) {
            showSection(sectionOrder[currentIndex - 1]);
        }
    }
}

document.addEventListener('touchstart', e => {
    // Mencegah swipe tidak sengaja saat interaksi dengan input/chart
    const tagName = e.target.tagName.toLowerCase();
    const isClickable = ['input', 'select', 'textarea', 'canvas', 'button'].includes(tagName);
    // Juga mengecek apakah target berada di dalam elemen yang bisa di-scroll secara horizontal,
    // tapi karena aplikasi ini simpel, filter tagName sudah cukup memadai.
    if (isClickable) {
        touchStartX = null;
        return;
    }
    touchStartX = e.changedTouches[0].screenX;
}, { passive: true });

document.addEventListener('touchend', e => {
    if (touchStartX === null) return;
    touchEndX = e.changedTouches[0].screenX;
    handleSwipe();
}, { passive: true });

// Launch App
document.addEventListener('DOMContentLoaded', init);
