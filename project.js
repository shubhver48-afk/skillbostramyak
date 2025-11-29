/* =======================================================
   project.js -- Final app logic for SkillBoost (Single page)
   ======================================================= */

/* ---------------------------
   Constants & LocalStorage keys
   --------------------------- */
const LS_KEYS = {
    PREFS: "skillboost_prefs_v1",
    PROGRESS: "skillboost_progress_v1",
    HISTORY: "skillboost_history_v1",
    SUGGESTIONS: "skillboost_suggestions_v1",
    STATS: "skillboost_stats_v1",
    STREAK: "skillboost_streak_v1"
};

/* ---------------------------
   App state
   --------------------------- */
let challenges = {};        // will be filled by buildChallenges()
let currentChallenge = null;
let qIndex = 0;
let questionStartTime = null;
let challengeScore = 0;
let totalScore = loadProgress().totalScore || 0;
let streak = loadStreak();
let stats = loadStats();    // {scoreTimeline:[], skillStats:{critical,communication,empathy}, totalTime, completed}
let chartLine = null;
let chartBar = null;

/* ---------------------------
   Build sample challenges (10 challenges × 10 questions)
   This generates placeholders for challenges 1..10 (real text for a few).
   You can replace or expand with real content easily.
   --------------------------- */
function buildChallenges() {
    // helper to create a template question
    const qTemplate = (id) => ({
        context: `Scenario ${id}: You are in a common real-life situation.`,
        characters: "You, Other Person",
        setting: "General setting",
        image: "https://cdn-icons-png.flaticon.com/512/4715/4715423.png",
        question: `Situation ${id}: How would you respond?`,
        correct: "C",
        hint: "Be calm, assertive and respectful.",
        options: {
            A: "Aggressive / confrontational reply",
            B: "Passive / avoidant reply",
            C: "Tactful / assertive reply (best)",
            D: "Dismissive / inappropriate reply"
        }
    });

    // create 10 challenges with 10 questions each
    for (let c = 1; c <= 10; c++) {
        challenges[c] = [];
        for (let i = 1; i <= 10; i++) {
            // For challenge 1 and 2 provide nicer contextual text; others use generic
            if (c === 1 && i === 1) {
                challenges[c].push({
                    context: "You and your friend Riya are working on a project. Riya starts disagreeing loudly.",
                    characters: "You, Riya (friend & teammate)",
                    setting: "College library project room",
                    image: "https://cdn-icons-png.flaticon.com/512/4715/4715423.png",
                    question: "Riya disagrees with your idea harshly. How would you respond politely?",
                    correct: "C",
                    hint: "Stay calm, ask why — explain your point respectfully.",
                    options: {
                        A: "Raise your voice too.",
                        B: "Ignore her completely.",
                        C: "Calmly explain your point and ask about her objection.",
                        D: "Walk away without talking."
                    }
                });
            } else if (c === 1 && i === 2) {
                challenges[c].push({
                    context: "A classmate keeps interrupting you during a discussion.",
                    characters: "You, Classmate",
                    setting: "Classroom",
                    image: "https://cdn-icons-png.flaticon.com/512/2922/2922561.png",
                    question: "How do you handle repeated interruptions?",
                    correct: "C",
                    hint: "Use polite assertive language: ask them to let you finish.",
                    options: {
                        A: "Tell them to shut up.",
                        B: "Stop speaking altogether.",
                        C: "Politely say: 'Let me finish, then I’ll listen.'",
                        D: "Complain loudly to the teacher."
                    }
                });
            } else {
                // Generic
                challenges[c].push(qTemplate(`${c}.${i}`));
            }
        }
    }
}

// Build on load
buildChallenges();

/* ---------------------------
   Utility: LocalStorage helpers
   --------------------------- */
function savePreferences(prefs) {
    localStorage.setItem(LS_KEYS.PREFS, JSON.stringify(prefs));
}
function loadPreferences() {
    return JSON.parse(localStorage.getItem(LS_KEYS.PREFS) || "{}");
}

function saveProgress(data) {
    // data: { totalScore, stats, history }
    const prev = loadProgress();
    const merged = Object.assign({}, prev, data);
    localStorage.setItem(LS_KEYS.PROGRESS, JSON.stringify(merged));
}

function loadProgress() {
    return JSON.parse(localStorage.getItem(LS_KEYS.PROGRESS) || "{}");
}

function saveHistory(historyArr) {
    localStorage.setItem(LS_KEYS.HISTORY, JSON.stringify(historyArr || []));
}
function loadHistory() {
    return JSON.parse(localStorage.getItem(LS_KEYS.HISTORY) || "[]");
}

function saveStats(s) {
    localStorage.setItem(LS_KEYS.STATS, JSON.stringify(s));
}
function loadStats() {
    const def = {
        scoreTimeline: [],            // line chart
        skillStats: {critical:0,communication:0,empathy:0}, // bar chart
        totalTime: 0,                 // seconds
        completed: 0
    };
    return Object.assign(def, JSON.parse(localStorage.getItem(LS_KEYS.STATS) || "{}"));
}

function saveStreak(n) {
    localStorage.setItem(LS_KEYS.STREAK, JSON.stringify(n));
}
function loadStreak() {
    return JSON.parse(localStorage.getItem(LS_KEYS.STREAK) || "0");
}

function saveSuggestion(text) {
    const arr = JSON.parse(localStorage.getItem(LS_KEYS.SUGGESTIONS) || "[]");
    arr.push({text, date: new Date().toISOString()});
    localStorage.setItem(LS_KEYS.SUGGESTIONS, JSON.stringify(arr));
}

/* ---------------------------
   Challenge lifecycle functions
   --------------------------- */

function startChallenge(num) {
    if (!challenges[num] || challenges[num].length === 0) {
        alert("This challenge is empty. Please pick another one.");
        return;
    }
    currentChallenge = num;
    qIndex = 0;
    challengeScore = 0;
    document.getElementById("challengeSelection").style.display = "none";
    document.getElementById("scenarioCard").style.display = "block";
    // initialize timer
    questionStartTime = null;
    showElement("feedbackPanel", false);
    loadQuestion();
    startTimerForQuestion();
    // save preferences: last challenge
    const prefs = loadPreferences();
    prefs.lastChallenge = num;
    savePreferences(prefs);
}

function loadQuestion() {
    const q = (challenges[currentChallenge] || [])[qIndex];
    if (!q) {
        endChallenge();
        return;
    }

    // Fill UI
    document.getElementById("scenarioContextText").innerText = q.context;
    document.getElementById("scenarioCharacters").innerText = q.characters;
    document.getElementById("scenarioSetting").innerText = q.setting;
    document.getElementById("scenarioQuestion").innerText = q.question;
    document.getElementById("scenarioImage").src = q.image || "";

    // build options UI (radio list with labels)
    const box = document.getElementById("scenarioOptions");
    box.innerHTML = "";
    Object.keys(q.options).forEach(letter => {
        const label = document.createElement("label");
        label.className = "option-card";
        label.tabIndex = 0;

        const input = document.createElement("input");
        input.type = "radio";
        input.name = "answer";
        input.value = letter;

        const span = document.createElement("span");
        span.innerHTML = `<b>${letter}.</b> ${q.options[letter]}`;

        label.appendChild(input);
        label.appendChild(span);

        // clicking label selects the radio
        label.addEventListener("click", () => {
            input.checked = true;
            // accessible: focus
            input.focus();
        });

        box.appendChild(label);
    });

    // reset hint box and feedback
    document.getElementById("hintBox").innerText = "";
    showElement("feedbackPanel", false);

    // start per-question timer
    startTimerForQuestion();
}

/* ---------------------------
   Per-question timer & time bonus
   --------------------------- */
let questionTimerStart = null;
function startTimerForQuestion() {
    questionTimerStart = Date.now();
}
function timeTakenSec() {
    if (!questionTimerStart) return 9999;
    return Math.floor((Date.now() - questionTimerStart) / 1000);
}

/* ---------------------------
   Submit answer
   --------------------------- */
function submitAnswer() {
    const selected = document.querySelector('input[name="answer"]:checked');
    if (!selected) {
        alert("Please select an option!");
        return;
    }

    const q = challenges[currentChallenge][qIndex];
    const userChoice = selected.value;
    const timeSec = timeTakenSec();

    // scoring algorithm
    // base: correct +10, wrong -3
    // hintUsed? stored as attribute on question (use hintUsed flag)
    // speed bonus: if timeSec <= 8 → +2; <= 15 → +1
    // streak multiplier: 1 + (streak * 0.03)
    const streakMultiplier = 1 + (streak * 0.03);
    let points = 0;
    let verdict = "";
    if (userChoice === q.correct) {
        points = 10;
        verdict = "correct";
    } else {
        points = -3;
        verdict = "incorrect";
    }

    // time bonus
    if (timeSec <= 8 && points > 0) points += 2;
    else if (timeSec <= 15 && points > 0) points += 1;

    // check if hint was used for this question (we store on q._hintUsed)
    if (q._hintUsed) points -= 2; // penalty for hint

    // apply streak multiplier (only on positive points)
    if (points > 0) points = Math.round(points * streakMultiplier);

    challengeScore += points;
    totalScore += points;

    // update stats (skill distribution heuristics)
    updateSkillStats(userChoice === q.correct);

    // record history for this single question
    recordHistory({
        challenge: currentChallenge,
        questionIndex: qIndex,
        text: q.question,
        selected: userChoice,
        correct: q.correct,
        points,
        timeSec,
        date: new Date().toISOString()
    });

    // show feedback
    showFeedbackForQuestion(q, userChoice, points, verdict, timeSec);

    // stop timer for this question
    questionTimerStart = null;
}

/* ---------------------------
   Skip question
   --------------------------- */
function skipQuestion() {
    // penalty -5
    const penalty = -5;
    challengeScore += penalty;
    totalScore += penalty;

    recordHistory({
        challenge: currentChallenge,
        questionIndex: qIndex,
        text: challenges[currentChallenge][qIndex].question,
        selected: "SKIPPED",
        correct: false,
        points: penalty,
        timeSec: timeTakenSec(),
        date: new Date().toISOString()
    });

    // reveal feedback about penalty and reason
    showGenericFeedback("Skipped", `You skipped the question. Penalty: ${penalty} points.`);

    // move to next after small delay (or via Next button)
}

/* ---------------------------
   Hint
   --------------------------- */
function showHint() {
    const q = challenges[currentChallenge][qIndex];
    if (!q) return;
    if (q._hintUsed) return; // only once
    q._hintUsed = true;
    // show hint
    document.getElementById("hintBox").innerText = "Hint: " + (q.hint || "Think calm and assertive.");
    // penalty shown at time of final calculation (we subtract when scoring)
}

/* ---------------------------
   Show feedback (detailed)
   --------------------------- */
function showFeedbackForQuestion(q, userChoice, points, verdict, timeSec) {
    const titleEl = document.getElementById("feedbackTitle");
    const msgEl = document.getElementById("feedbackMessage");
    const impactEl = document.getElementById("impactBox");
    const betterEl = document.getElementById("betterBox");
    const criticalEl = document.getElementById("criticalBox");
    const pointsEl = document.getElementById("pointsBox");

    // Title and result
    if (verdict === "correct") {
        titleEl.innerText = "✅ Great Choice!";
        titleEl.style.color = "var(--good)";
    } else if (verdict === "incorrect") {
        titleEl.innerText = "⚠️ Not Quite...";
        titleEl.style.color = "var(--bad)";
    } else {
        titleEl.innerText = "ℹ️ Feedback";
        titleEl.style.color = "var(--primary)";
    }

    // Basic feedback message
    msgEl.innerText = `You chose option ${userChoice}. This earned ${points} points (time: ${timeSec}s).`;

    // Impact analysis (simple heuristics)
    let emotional = "", professional = "", relationship = "";
    if (userChoice === "A") {
        emotional = "This likely made the person feel defensive.";
        professional = "May damage work relationships.";
        relationship = "Creates distance.";
    } else if (userChoice === "B") {
        emotional = "May leave the other person confused or unsatisfied.";
        professional = "Missed chance to clarify at work.";
        relationship = "Could make you seem disengaged.";
    } else if (userChoice === "C") {
        emotional = "Builds trust and reduces defensiveness.";
        professional = "Maintains respectful collaboration.";
        relationship = "Strengthens the relationship.";
    } else {
        emotional = "Seems dismissive — could feel insulting.";
        professional = "May seriously harm workplace rapport.";
        relationship = "Creates distance and hurt feelings.";
    }
    impactEl.innerHTML = `<strong>Emotional Impact:</strong> ${emotional}
                          <br><strong>Professional Impact:</strong> ${professional}
                          <br><strong>Relationship Impact:</strong> ${relationship}`;

    // Better alternative if wrong
    if (userChoice !== q.correct) {
        betterEl.innerHTML = `<strong>Better Alternative:</strong><br>
                              A tactful response would have been: <em>Option ${q.correct}</em> — "${q.options[q.correct]}".`;
    } else {
        betterEl.innerHTML = `<strong>Good job.</strong> This was the tactful choice.`;
    }

    // Critical thinking breakdown
    criticalEl.innerHTML = `<strong>Why this matters:</strong>
                            <p>Choosing a tactful, assertive response avoids escalation, preserves relationships, and leads to clearer outcomes.
                            <br><em>Tip:</em> Use "I feel... when... because..." statements and ask open questions to understand the other person.</p>`;

    // Points earned/lost
    pointsEl.innerHTML = `<strong>Points:</strong> ${points >= 0 ? "+"+points : points}`;

    // show panel
    showElement("feedbackPanel", true);

    // Update overall stats and UI
    updateAfterAnswer(points);

    // Optionally auto-advance after 1.4s or wait for user click 'Next Scenario'
    // Here we let user click Next, but we also set a small auto show of Next button after 900ms
}

/* ---------------------------
   Generic feedback helper
   --------------------------- */
function showGenericFeedback(title, message) {
    document.getElementById("feedbackTitle").innerText = title;
    document.getElementById("feedbackMessage").innerText = message;
    document.getElementById("impactBox").innerHTML = "";
    document.getElementById("betterBox").innerHTML = "";
    document.getElementById("criticalBox").innerHTML = "";
    document.getElementById("pointsBox").innerHTML = "";
    showElement("feedbackPanel", true);
}

/* ---------------------------
   After showing feedback: updating persistent stats
   --------------------------- */
function updateAfterAnswer(points) {
    // Stats timeline
    stats.scoreTimeline.push(points);
    // totals
    stats.totalTime += timeTakenSec();
    stats.completed += 1;

    // update localStorage
    saveStats(stats);

    // update progress object
    saveProgress({ totalScore });

    // update UI widgets (progress bars etc.)
    updateDashboardIndicators();

    // update charts
    refreshCharts();

    // motivational message if large improvement
    const recentSum = stats.scoreTimeline.slice(-5).reduce((a,b)=>a+b,0);
    if (recentSum > 30) celebrate("You've improved a lot recently — great streak!");
}

/* ---------------------------
   Update skill stats heuristics
   --------------------------- */
function updateSkillStats(correct) {
    if (correct) {
        stats.skillStats.communication += 3;
        stats.skillStats.critical += 2;
        stats.skillStats.empathy += 2;
    } else {
        stats.skillStats.communication += 0;
        stats.skillStats.critical += 0;
        stats.skillStats.empathy -= 0.5;
    }
    saveStats(stats);
}

/* ---------------------------
   Record history entry
   --------------------------- */
function recordHistory(entry) {
    // entry: {challenge, questionIndex, text, selected, correct, points, timeSec, date}
    const arr = loadHistory();
    arr.push(entry);
    saveHistory(arr);
}

/* ---------------------------
   Next after feedback: move to next Q or end
   --------------------------- */
function nextAfterFeedback() {
    // hide feedback first
    showElement("feedbackPanel", false);
    // move to next q
    qIndex++;
    if (qIndex >= (challenges[currentChallenge] || []).length) {
        endChallenge();
    } else {
        loadQuestion();
    }
}

/* ---------------------------
   End of challenge
   --------------------------- */
function endChallenge() {
    // update total progress & streak
    // increment streak if today has activity
    updateStreakOnComplete();

    // show summary inside scenario card
    document.getElementById("scenarioContextText").innerText = `Challenge ${currentChallenge} completed!`;
    document.getElementById("scenarioQuestion").innerText = `You scored ${challengeScore} points in this challenge. Total Score: ${totalScore}`;

    // replace options area with a "Try another" button
    const options = document.getElementById("scenarioOptions");
    options.innerHTML = `<div style="margin-top:20px;">
        <button class="btn" onclick="restartChallenges()">Try Another Challenge</button>
        <button class="btn secondary" onclick="viewStatistics()">View Statistics</button>
    </div>`;

    // persist progress & stats
    saveProgress({ totalScore });
    saveStats(stats);
}

/* ---------------------------
   Restart to challenge selection
   --------------------------- */
function restartChallenges() {
    document.getElementById("scenarioCard").style.display = "none";
    document.getElementById("challengeSelection").style.display = "block";
    // scroll up
    document.getElementById("challengeSelection").scrollIntoView({behavior:"smooth"});
}

/* ---------------------------
   Utility: show/hide DOM by id
   --------------------------- */
function showElement(id, show) {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.display = show ? "block" : "none";
}

/* ---------------------------
   Statistics & Charts
   --------------------------- */
   /* ---------------------------
   Statistics & Charts (PASTEL + HIGH CONTRAST)
   --------------------------- */
function initCharts() {

    const axisColor = "rgba(255,255,255,0.85)";
    const gridColor = "rgba(255,255,255,0.25)";
    const labelColor = "#ffffff";

    /* -----------------------------
       LINE CHART — Score Over Time
    ------------------------------*/
    const ctxLine = document.getElementById("scoreLineChart");
    if (ctxLine) {

        if (chartLine) chartLine.destroy();

        chartLine = new Chart(ctxLine, {
            type: 'line',
            data: {
                labels: stats.scoreTimeline.map((_, i) => i + 1),
                datasets: [{
                    label: 'Score Trend',
                    data: stats.scoreTimeline,
                    borderColor: "rgba(122,182,255,1)",
                    backgroundColor: "rgba(122,182,255,0.25)",
                    borderWidth: 3,
                    pointRadius: 5,
                    pointBackgroundColor: "#ffffff",
                    pointBorderColor: "rgba(122,182,255,1)",
                    tension: 0.35,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        labels: { color: labelColor, font: { size: 14 } }
                    }
                },
                scales: {
                    x: {
                        ticks: { color: axisColor, font: { size: 13 } },
                        grid: { color: gridColor }
                    },
                    y: {
                        ticks: { color: axisColor, font: { size: 13 } },
                        grid: { color: gridColor }
                    }
                }
            }
        });
    }

    /* -----------------------------
       BAR CHART — Skill Comparison
    ------------------------------*/
    const ctxBar = document.getElementById("skillBarChart");
    if (ctxBar) {

        if (chartBar) chartBar.destroy();

        chartBar = new Chart(ctxBar, {
            type: 'bar',
            data: {
                labels: ['Critical Thinking', 'Communication', 'Empathy'],
                datasets: [{
                    label: 'Skill Levels',
                    data: [
                        stats.skillStats.critical,
                        stats.skillStats.communication,
                        stats.skillStats.empathy
                    ],
                    backgroundColor: [
                        "rgba(122,182,255,0.8)",
                        "rgba(255,184,108,0.8)",
                        "rgba(155,255,180,0.8)"
                    ],
                    borderRadius: 12
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        labels: { color: labelColor, font: { size: 14 } }
                    }
                },
                scales: {
                    x: {
                        ticks: { color: axisColor, font: { size: 13 } },
                        grid: { color: gridColor }
                    },
                    y: {
                        ticks: { color: axisColor, font: { size: 13 } },
                        grid: { color: gridColor }
                    }
                }
            }
        });
    }

    refreshCharts();
}

function initCharts() {
    // line chart
    const ctxLine = document.getElementById("scoreLineChart");
    if (ctxLine) {
        chartLine = new Chart(ctxLine, {
            type: 'line',
            data: {
                labels: stats.scoreTimeline.map((_,i)=> i+1),
                datasets: [{
                    label: 'Recent Points',
                    data: stats.scoreTimeline,
                    borderColor: '#6c63ff',
                    backgroundColor: 'rgba(108,99,255,0.12)',
                    tension: 0.2,
                    fill: true
                }]
            },
            options: { responsive: true, plugins: { legend: { display: false } } }
        });
    }

    // bar chart
    const ctxBar = document.getElementById("skillBarChart");
    if (ctxBar) {
        chartBar = new Chart(ctxBar, {
            type: 'bar',
            data: {
                labels: ['Critical', 'Communication', 'Empathy'],
                datasets: [{
                    label: 'Skill Score',
                    data: [
                        stats.skillStats.critical || 0,
                        stats.skillStats.communication || 0,
                        stats.skillStats.empathy || 0
                    ],
                    backgroundColor: ['#6c63ff','#a79fff','#70d6c4']
                }]
            },
            options: { responsive: true, plugins: { legend: { display: false } } }
        });
    }

    refreshCharts();
}
function refreshCharts() {
    // update line
    if (chartLine) {
        chartLine.data.labels = stats.scoreTimeline.map((_,i)=> i+1);
        chartLine.data.datasets[0].data = stats.scoreTimeline;
        chartLine.update();
    }
    // update bar
    if (chartBar) {
        chartBar.data.datasets[0].data = [
            stats.skillStats.critical,
            stats.skillStats.communication,
            stats.skillStats.empathy
        ];
        chartBar.update();
    }
    // update history UI
    renderHistoryList();
    renderStrengthsWeaknesses();
    renderTimeAndStreak();
}

/* ---------------------------
   Render scenario history list
   --------------------------- */
function renderHistoryList() {
    const list = document.getElementById("scenarioHistory");
    if (!list) return;
    const arr = loadHistory();
    list.innerHTML = "";
    arr.slice().reverse().forEach((it, idx) => {
        const li = document.createElement("li");
        li.innerHTML = `<span class="history-text">Challenge ${it.challenge} Q${it.questionIndex+1}</span>
                        <span class="history-status ${it.points>0 ? 'correct' : 'wrong'}">
                          ${it.points>0 ? '✔' : '✘'} ${it.points>0 ? 'Correct' : 'Incorrect'}
                        </span>
                        <button class="small-btn" onclick="replayHistory(${arr.length - 1 - idx})">Replay</button>`;
        list.appendChild(li);
    });
}
function replayHistory(index) {
    const arr = loadHistory();
    const entry = arr[index];
    if (!entry) return alert("Entry not found.");
    // For now, show a quick modal with the question
    alert(`Replay: ${entry.text}\nYou answered: ${entry.selected}\nPoints: ${entry.points}`);
}

/* ---------------------------
   Strengths & weaknesses render
   --------------------------- */
function renderStrengthsWeaknesses() {
    const strengthList = document.getElementById("strengthList");
    const weaknessList = document.getElementById("weaknessList");
    if (!strengthList || !weaknessList) return;

    strengthList.innerHTML = "";
    weaknessList.innerHTML = "";

    const s = stats.skillStats;
    if (s.communication >= 20) strengthList.innerHTML += "<li>Great professional communication</li>";
    else weaknessList.innerHTML += "<li>Improve communication clarity</li>";

    if (s.critical >= 20) strengthList.innerHTML += "<li>Strong decision-making</li>";
    else weaknessList.innerHTML += "<li>Practice critical thinking</li>";

    if (s.empathy >= 15) strengthList.innerHTML += "<li>Good empathy</li>";
    else weaknessList.innerHTML += "<li>Work on empathy & validation</li>";
}

/* ---------------------------
   Time & streak rendering
   --------------------------- */
function renderTimeAndStreak() {
    document.getElementById("totalTime").innerText = Math.floor(stats.totalTime / 60) + " min";
    document.getElementById("avgTime").innerText = Math.round((stats.totalTime / Math.max(1, stats.completed)) ) + " sec";
    document.getElementById("streakCount").innerText = streak || 0;
}

/* ---------------------------
   Streak update logic
   --------------------------- */
function updateStreakOnComplete() {
    const lastDate = JSON.parse(localStorage.getItem(LS_KEYS.STREAK + "_date") || "null");
    const today = (new Date()).toDateString();
    if (lastDate === today) {
        // already counted today
    } else {
        const yesterday = new Date(Date.now() - 86400000).toDateString();
        if (lastDate === yesterday) {
            streak = (streak || 0) + 1;
        } else {
            streak = 1;
        }
        localStorage.setItem(LS_KEYS.STREAK + "_date", JSON.stringify(today));
        saveStreak(streak);
    }
    document.getElementById("streakCount").innerText = streak;
}

/* ---------------------------
   Dashboard indicators update
   --------------------------- */
function updateDashboardIndicators() {
    // Simple: map skill stats to percentage
    const c = stats.skillStats;
    const total = (c.critical + c.communication + Math.max(0,c.empathy)) || 1;
    document.getElementById("critVal").innerText = `${Math.round((c.critical/total)*100)}%`;
    document.getElementById("commVal").innerText = `${Math.round((c.communication/total)*100)}%`;
    document.getElementById("empVal").innerText = `${Math.round((c.empathy/total)*100)}%`;
}

/* ---------------------------
   Export data
   --------------------------- */
function exportData() {
    const data = {
        prefs: loadPreferences(),
        progress: loadProgress(),
        stats: stats,
        history: loadHistory()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {type: "application/json"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "SkillBoost_Report.json";
    a.click();
}

/* ---------------------------
   Reset progress
   --------------------------- */
function confirmReset() {
    document.getElementById("resetModal").style.display = "flex";
}
function closeResetModal() {
    document.getElementById("resetModal").style.display = "none";
}
function resetProgress() {
    if (!confirm("Reset all progress? This cannot be undone.")) {
        closeResetModal();
        return;
    }
    localStorage.removeItem(LS_KEYS.PROGRESS);
    localStorage.removeItem(LS_KEYS.HISTORY);
    localStorage.removeItem(LS_KEYS.STATS);
    localStorage.removeItem(LS_KEYS.SUGGESTIONS);
    localStorage.removeItem(LS_KEYS.STREAK);
    localStorage.removeItem(LS_KEYS.STREAK + "_date");
    // reset in-memory
    stats = loadStats();
    totalScore = 0;
    streak = 0;
    closeResetModal();
    alert("Progress reset.");
    refreshCharts();
    updateDashboardIndicators();
}

/* ---------------------------
   Suggestion submit
   --------------------------- */
function submitSuggestion() {
    const txt = document.getElementById("scenarioSuggest").value.trim();
    if (!txt) {
        document.getElementById("suggestionMessage").innerText = "Please write something to suggest.";
        return;
    }
    saveSuggestion(txt);
    document.getElementById("scenarioSuggest").value = "";
    document.getElementById("suggestionMessage").innerText = "Thanks — suggestion saved locally.";
}

/* ---------------------------
   Accessibility helpers
   --------------------------- */
// allow keyboard selection of options
document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const radios = Array.from(document.querySelectorAll('input[name="answer"]'));
        if (!radios.length) return;
        let idx = radios.findIndex(r => r.checked);
        if (e.key === "ArrowDown") idx = Math.min(radios.length - 1, idx + 1);
        else idx = Math.max(0, idx - 1);
        radios[idx].checked = true;
        radios[idx].focus();
    }
});

/* ---------------------------
   Mini celebratory animation / message
   --------------------------- */
function celebrate(msg) {
    // simple toast
    const toast = document.createElement("div");
    toast.style.position = "fixed";
    toast.style.right = "20px";
    toast.style.bottom = "20px";
    toast.style.background = "white";
    toast.style.color = "var(--text-dark)";
    toast.style.padding = "14px 18px";
    toast.style.borderRadius = "12px";
    toast.style.boxShadow = "0 8px 30px rgba(0,0,0,0.12)";
    toast.style.zIndex = 9999;
    toast.innerText = msg || "Well done!";
    document.body.appendChild(toast);
    setTimeout(()=> {
        toast.style.transition = "opacity 0.6s";
        toast.style.opacity = 0;
        setTimeout(()=> toast.remove(), 700);
    }, 2000);
}

/* ---------------------------
   Helper: view statistics
   --------------------------- */
function viewStatistics() {
    document.getElementById("statistics").scrollIntoView({behavior:"smooth"});
    // ensure charts exist
    setTimeout(()=>{ initCharts(); }, 250);
}

/* ---------------------------
   Load saved state at startup
   --------------------------- */
function initApp() {
    // populate charts if stats exist
    setTimeout(()=>{
        initCharts();
        updateDashboardIndicators();
        renderHistoryList();
        renderStrengthsWeaknesses();
        renderTimeAndStreak();
    }, 200);

    // wire up hint hotkey (h)
    document.addEventListener("keydown", (e)=>{
        if (e.key.toLowerCase() === "h") {
            const panel = document.getElementById("scenarioCard");
            if (panel && panel.style.display !== "none") showHint();
        }
    });
}

// start
initApp();

/* ============================
   Expose some functions globally
   (so they can be called from inline HTML)
   ============================ */
window.startChallenge = startChallenge;
window.submitAnswer = submitAnswer;
window.skipQuestion = skipQuestion;
window.showHint = showHint;
window.nextAfterFeedback = nextAfterFeedback;
window.restartChallenges = restartChallenges;
window.exportData = exportData;
window.confirmReset = confirmReset;
window.closeResetModal = closeResetModal;
window.resetProgress = resetProgress;
window.submitSuggestion = submitSuggestion;
window.viewStatistics = viewStatistics;
window.scrollToChallenges = () => document.getElementById("challengeSelection").scrollIntoView({behavior:"smooth"});

