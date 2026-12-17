var DATABASE_KEY = "test-platform-v5";
var PASS_PERCENT = 70;
var SECONDS_PER_QUESTION = 60;
function getRequiredElement(id) {
    var element = document.getElementById(id);
    if (element === null) {
        throw new Error("Не найден элемент страницы: " + id);
    }
    return element;
}
var mainElement = getRequiredElement("main");
var footerElement = getRequiredElement("side-foot");
var database = {
    subjects: [],
    questions: []
};
var currentPage = "crud";
var activeSubjectId = null;
var questionSearchText = "";
var testState = {
    stage: "start",
    name: "",
    subjectId: null
};
var timerId = null;
var storageIsAvailable = true;
function getCurrentTime() {
    return new Date().getTime();
}
function createId() {
    var randomNumber = Math.floor(Math.random() * 2000000000);
    return getCurrentTime() + "-" + randomNumber;
}
function createSampleDatabase() {
    var mathId = createId();
    var historyId = createId();
    return {
        subjects: [
            { id: mathId, name: "Математика", shuffle: true },
            { id: historyId, name: "История", shuffle: false },
        ],
        questions: [
            {
                id: createId(),
                subjectId: mathId,
                text: "Сколько будет 7 × 8?",
                options: ["54", "56", "64", "48"],
                correctIndex: 1
            },
            {
                id: createId(),
                subjectId: mathId,
                text: "Корень из 144?",
                options: ["12", "14", "11"],
                correctIndex: 0
            },
            {
                id: createId(),
                subjectId: mathId,
                text: "Чему равна сумма углов треугольника?",
                options: ["90°", "360°", "180°"],
                correctIndex: 2
            },
            {
                id: createId(),
                subjectId: historyId,
                text: "В каком году началась Вторая мировая война?",
                options: ["1939", "1941", "1914", "1945"],
                correctIndex: 0
            },
            {
                id: createId(),
                subjectId: historyId,
                text: "Столица государства Амира Темура?",
                options: ["Бухара", "Самарканд", "Хива"],
                correctIndex: 1
            },
        ]
    };
}
function isRecord(value) {
    return typeof value === "object" && value !== null;
}
function isUnknownArray(value) {
    return Array.isArray(value);
}
function isSubject(value) {
    if (!isRecord(value)) {
        return false;
    }
    return (typeof value.id === "string" &&
        value.id.trim() !== "" &&
        typeof value.name === "string" &&
        value.name.trim() !== "" &&
        typeof value.shuffle === "boolean");
}
function isQuestion(value, subjects) {
    if (!isRecord(value)) {
        return false;
    }
    if (typeof value.id !== "string" ||
        value.id.trim() === "" ||
        typeof value.subjectId !== "string" ||
        typeof value.text !== "string" ||
        normalizeText(value.text) === "") {
        return false;
    }
    var subjectExists = false;
    for (var _i = 0, subjects_1 = subjects; _i < subjects_1.length; _i++) {
        var subject = subjects_1[_i];
        if (subject.id === value.subjectId) {
            subjectExists = true;
            break;
        }
    }
    if (!subjectExists || !isUnknownArray(value.options)) {
        return false;
    }
    var options = value.options;
    if (options.length < 2 || options.length > 4) {
        return false;
    }
    var cleanOptions = [];
    for (var _a = 0, options_1 = options; _a < options_1.length; _a++) {
        var option = options_1[_a];
        if (typeof option !== "string" || normalizeText(option) === "") {
            return false;
        }
        cleanOptions.push(option);
    }
    if (typeof value.correctIndex !== "number" ||
        !Number.isInteger(value.correctIndex) ||
        value.correctIndex < 0 ||
        value.correctIndex >= cleanOptions.length) {
        return false;
    }
    return true;
}
function loadDatabase() {
    var savedText;
    try {
        savedText = localStorage.getItem(DATABASE_KEY);
    }
    catch (error) {
        console.error("Не удалось прочитать данные из браузера.", error);
        return createSampleDatabase();
    }
    if (savedText === null) {
        return createSampleDatabase();
    }
    var savedData;
    try {
        savedData = JSON.parse(savedText);
    }
    catch (error) {
        console.error("Сохранённые данные повреждены.", error);
        return createSampleDatabase();
    }
    if (!isRecord(savedData)) {
        console.warn("Сохранённые данные имеют неверный формат.");
        return createSampleDatabase();
    }
    if (!isUnknownArray(savedData.subjects) ||
        !isUnknownArray(savedData.questions)) {
        console.warn("В сохранённых данных не найдены предметы или вопросы.");
        return createSampleDatabase();
    }
    var subjects = [];
    for (var _i = 0, _a = savedData.subjects; _i < _a.length; _i++) {
        var savedSubject = _a[_i];
        if (isSubject(savedSubject)) {
            subjects.push(savedSubject);
        }
    }
    var questions = [];
    for (var _b = 0, _c = savedData.questions; _b < _c.length; _b++) {
        var savedQuestion = _c[_b];
        if (isQuestion(savedQuestion, subjects)) {
            questions.push(savedQuestion);
        }
    }
    return { subjects: subjects, questions: questions };
}
function saveDatabase() {
    try {
        localStorage.setItem(DATABASE_KEY, JSON.stringify(database));
        storageIsAvailable = true;
    }
    catch (error) {
        if (storageIsAvailable) {
            console.error("Не удалось сохранить данные.", error);
            showToast("Не удалось сохранить данные в браузере.");
        }
        storageIsAvailable = false;
    }
}
function createElement(tagName, className, text) {
    if (className === void 0) { className = ""; }
    if (text === void 0) { text = ""; }
    var element = document.createElement(tagName);
    if (className !== "") {
        element.className = className;
    }
    element.textContent = text;
    return element;
}
function createButton(text, className) {
    if (className === void 0) { className = "btn"; }
    var button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = text;
    return button;
}
function getSubjectById(subjectId) {
    if (subjectId === null) {
        return null;
    }
    for (var _i = 0, _a = database.subjects; _i < _a.length; _i++) {
        var subject = _a[_i];
        if (subject.id === subjectId) {
            return subject;
        }
    }
    return null;
}
function getSubjectName(subjectId) {
    var subject = getSubjectById(subjectId);
    if (subject === null) {
        return "Удалённый предмет";
    }
    return subject.name;
}
function getQuestionsForSubject(subjectId) {
    var questions = [];
    for (var _i = 0, _a = database.questions; _i < _a.length; _i++) {
        var question = _a[_i];
        if (question.subjectId === subjectId) {
            questions.push(question);
        }
    }
    return questions;
}
function shuffleItems(items) {
    var shuffledItems = [];
    for (var _i = 0, items_1 = items; _i < items_1.length; _i++) {
        var item = items_1[_i];
        shuffledItems.push(item);
    }
    for (var index = shuffledItems.length - 1; index > 0; index--) {
        var possibleIndexCount = index + 1;
        var randomPosition = Math.random() * possibleIndexCount;
        var randomIndex = Math.floor(randomPosition);
        var currentItem = shuffledItems[index];
        shuffledItems[index] = shuffledItems[randomIndex];
        shuffledItems[randomIndex] = currentItem;
    }
    return shuffledItems;
}
function formatTime(seconds) {
    var minutes = Math.floor(seconds / 60);
    var leftoverSeconds = seconds % 60;
    var minuteText = String(minutes);
    var secondText = String(leftoverSeconds);
    if (minutes < 10) {
        minuteText = "0" + minuteText;
    }
    if (leftoverSeconds < 10) {
        secondText = "0" + secondText;
    }
    return minuteText + ":" + secondText;
}
function getTestTimeInSeconds(questionCount) {
    return questionCount * SECONDS_PER_QUESTION;
}
function getSecondsLeft(deadline) {
    var millisecondsLeft = deadline - getCurrentTime();
    var secondsLeft = Math.ceil(millisecondsLeft / 1000);
    if (secondsLeft < 0) {
        return 0;
    }
    return secondsLeft;
}
function containsLetter(text) {
    for (var _i = 0, text_1 = text; _i < text_1.length; _i++) {
        var character = text_1[_i];
        var lowercaseCharacter = character.toLowerCase();
        var uppercaseCharacter = character.toUpperCase();
        if (lowercaseCharacter !== uppercaseCharacter) {
            return true;
        }
    }
    return false;
}
function normalizeText(text) {
    var trimmedText = text.trim();
    var normalizedText = "";
    var previousCharacterWasSpace = false;
    for (var _i = 0, trimmedText_1 = trimmedText; _i < trimmedText_1.length; _i++) {
        var character = trimmedText_1[_i];
        var isSpace = character.trim() === "";
        if (isSpace) {
            if (!previousCharacterWasSpace) {
                normalizedText += " ";
            }
            previousCharacterWasSpace = true;
            continue;
        }
        normalizedText += character;
        previousCharacterWasSpace = false;
    }
    return normalizedText;
}
function validateSubjectName(name, exceptSubjectId) {
    if (exceptSubjectId === void 0) { exceptSubjectId = null; }
    if (name.length === 0) {
        return "Введите название предмета.";
    }
    if (name.length < 2) {
        return "Название должно содержать хотя бы 2 символа.";
    }
    if (name.length > 60) {
        return "Название не должно быть длиннее 60 символов.";
    }
    if (!containsLetter(name)) {
        return "В названии должны быть буквы.";
    }
    for (var _i = 0, _a = database.subjects; _i < _a.length; _i++) {
        var subject = _a[_i];
        var isTheSameSubject = subject.id === exceptSubjectId;
        var hasSameName = subject.name.toLowerCase() === name.toLowerCase();
        if (!isTheSameSubject && hasSameName) {
            return "Предмет с таким названием уже есть.";
        }
    }
    return "";
}
function validateStudentName(name) {
    if (name.length === 0) {
        return "Введите имя.";
    }
    if (name.length < 2) {
        return "Имя должно содержать хотя бы 2 символа.";
    }
    if (name.length > 40) {
        return "Имя не должно быть длиннее 40 символов.";
    }
    return "";
}
function validateQuestion(text, options, correctIndex, subjectId, exceptQuestionId) {
    if (exceptQuestionId === void 0) { exceptQuestionId = null; }
    if (text.length < 3) {
        return "Текст вопроса должен содержать хотя бы 3 символа.";
    }
    if (options.length < 2 || options.length > 4) {
        return "У вопроса должно быть от 2 до 4 вариантов.";
    }
    for (var index = 0; index < options.length; index++) {
        if (options[index].length === 0) {
            return "Заполните все варианты ответа.";
        }
        for (var previousIndex = 0; previousIndex < index; previousIndex++) {
            var currentOption = options[index].toLowerCase();
            var previousOption = options[previousIndex].toLowerCase();
            if (currentOption === previousOption) {
                return "Варианты ответа не должны повторяться.";
            }
        }
    }
    if (!Number.isInteger(correctIndex) ||
        correctIndex < 0 ||
        correctIndex >= options.length) {
        return "Выберите номер правильного ответа.";
    }
    for (var _i = 0, _a = database.questions; _i < _a.length; _i++) {
        var question = _a[_i];
        var belongsToSameSubject = question.subjectId === subjectId;
        var isTheSameQuestion = question.id === exceptQuestionId;
        var hasSameText = question.text.toLowerCase() === text.toLowerCase();
        if (belongsToSameSubject && !isTheSameQuestion && hasSameText) {
            return "Такой вопрос в этом предмете уже есть.";
        }
    }
    return "";
}
function showToast(message) {
    var toast = createElement("div", "toast", message);
    document.body.append(toast);
    window.setTimeout(function () {
        toast.remove();
    }, 2500);
}
function showError(input, errorElement, message) {
    errorElement.textContent = message;
    if (input === null) {
        return;
    }
    input.classList.add("invalid");
    input.focus();
    var errorInput = input;
    function clearError() {
        errorInput.classList.remove("invalid");
        errorElement.textContent = "";
        errorInput.removeEventListener("input", clearError);
        errorInput.removeEventListener("change", clearError);
    }
    errorInput.addEventListener("input", clearError);
    errorInput.addEventListener("change", clearError);
}
function renderPage() {
    footerElement.textContent =
        database.subjects.length +
            " предметов · " +
            database.questions.length +
            " вопросов";
    updateNavigationButtons();
    if (currentPage === "crud") {
        renderManagePage();
        return;
    }
    renderTestPage();
}
function updateNavigationButtons() {
    var buttons = document.querySelectorAll(".nav-btn");
    for (var _i = 0, buttons_1 = buttons; _i < buttons_1.length; _i++) {
        var button = buttons_1[_i];
        button.classList.toggle("active", button.dataset.page === currentPage);
    }
}
function createSubject(subjectName) {
    var cleanName = normalizeText(subjectName);
    var errorMessage = validateSubjectName(cleanName);
    if (errorMessage !== "") {
        showToast(errorMessage);
        return;
    }
    var newSubject = {
        id: createId(),
        name: cleanName,
        shuffle: false
    };
    database.subjects.push(newSubject);
    activeSubjectId = newSubject.id;
    saveDatabase();
    renderPage();
}
function openModal(title, isSmall) {
    if (isSmall === void 0) { isSmall = false; }
    var overlay = createElement("div", "modal-bg");
    var content = createElement("div", isSmall ? "modal small" : "modal");
    content.setAttribute("role", "dialog");
    content.setAttribute("aria-modal", "true");
    content.append(createElement("h3", "", title));
    overlay.append(content);
    document.body.append(overlay);
    function close() {
        overlay.remove();
        document.removeEventListener("keydown", closeOnEscape);
    }
    function closeOnEscape(event) {
        if (event.key === "Escape") {
            close();
        }
    }
    document.addEventListener("keydown", closeOnEscape);
    overlay.addEventListener("click", function (event) {
        if (event.target === overlay) {
            close();
        }
    });
    return { content: content, close: close };
}
function showDeleteConfirmation(title, message, onDelete) {
    var modal = openModal(title, true);
    var messageElement = createElement("p", "", message);
    var buttons = createElement("div", "row end");
    var cancelButton = createButton("Отмена");
    var deleteButton = createButton("Удалить", "btn danger-fill");
    cancelButton.addEventListener("click", modal.close);
    deleteButton.addEventListener("click", function () {
        modal.close();
        onDelete();
    });
    buttons.append(cancelButton, deleteButton);
    modal.content.append(messageElement, buttons);
    deleteButton.focus();
}
function renameSubject(subject) {
    var modal = openModal("Настройки предмета", true);
    var nameLabel = createElement("label", "lbl", "Название");
    nameLabel.setAttribute("for", "subject-name");
    var nameInput = document.createElement("input");
    nameInput.id = "subject-name";
    nameInput.type = "text";
    nameInput.maxLength = 60;
    nameInput.value = subject.name;
    var shuffleLabel = document.createElement("label");
    shuffleLabel.className = "check";
    var shuffleInput = document.createElement("input");
    shuffleInput.type = "checkbox";
    shuffleInput.checked = subject.shuffle;
    shuffleLabel.append(shuffleInput, document.createTextNode(" Перемешивать вопросы и варианты"));
    var errorElement = createElement("div", "err");
    var buttons = createElement("div", "row end");
    var cancelButton = createButton("Отмена");
    var saveButton = createButton("Сохранить", "btn primary");
    function saveSettings() {
        var newName = normalizeText(nameInput.value);
        var errorMessage = validateSubjectName(newName, subject.id);
        if (errorMessage !== "") {
            showError(nameInput, errorElement, errorMessage);
            return;
        }
        subject.name = newName;
        subject.shuffle = shuffleInput.checked;
        saveDatabase();
        modal.close();
        showToast("Настройки сохранены.");
        renderPage();
    }
    cancelButton.addEventListener("click", modal.close);
    saveButton.addEventListener("click", saveSettings);
    nameInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            saveSettings();
        }
    });
    buttons.append(cancelButton, saveButton);
    modal.content.append(nameLabel, nameInput, shuffleLabel, errorElement, buttons);
    nameInput.focus();
}
function deleteSubject(subject) {
    var questionCount = getQuestionsForSubject(subject.id).length;
    var message = "Удалить предмет «" + subject.name + "»?";
    if (questionCount > 0) {
        message += " Вместе с ним будут удалены вопросы: " + questionCount + ".";
    }
    showDeleteConfirmation("Удалить предмет", message, function () {
        var remainingSubjects = [];
        for (var _i = 0, _a = database.subjects; _i < _a.length; _i++) {
            var savedSubject = _a[_i];
            if (savedSubject.id !== subject.id) {
                remainingSubjects.push(savedSubject);
            }
        }
        var remainingQuestions = [];
        for (var _b = 0, _c = database.questions; _b < _c.length; _b++) {
            var question = _c[_b];
            if (question.subjectId !== subject.id) {
                remainingQuestions.push(question);
            }
        }
        database.subjects = remainingSubjects;
        database.questions = remainingQuestions;
        if (activeSubjectId === subject.id) {
            activeSubjectId = null;
        }
        saveDatabase();
        renderPage();
    });
}
function createQuestion(subjectId, existingQuestion) {
    var title = existingQuestion === null ? "Новый вопрос" : "Редактировать вопрос";
    var modal = openModal(title);
    var textLabel = createElement("label", "lbl", "Текст вопроса");
    textLabel.setAttribute("for", "question-text");
    var textInput = document.createElement("textarea");
    textInput.id = "question-text";
    textInput.maxLength = 500;
    var options = ["", ""];
    var correctAnswerIndex = null;
    if (existingQuestion !== null) {
        textInput.value = existingQuestion.text;
        options = [];
        for (var _i = 0, _a = existingQuestion.options; _i < _a.length; _i++) {
            var option = _a[_i];
            options.push(option);
        }
        correctAnswerIndex = existingQuestion.correctIndex;
    }
    var characterCount = createElement("div", "counter");
    characterCount.textContent = textInput.value.length + " / 500";
    var optionsLabel = createElement("label", "lbl", "Варианты ответа (отметьте правильный)");
    var optionsContainer = createElement("div");
    var optionButtonContainer = createElement("div");
    var errorElement = createElement("div", "err");
    var buttons = createElement("div", "row end");
    var cancelButton = createButton("Отмена");
    var saveButton = createButton("Сохранить", "btn primary");
    function getOptionInput(index) {
        var optionInputs = optionsContainer.querySelectorAll(".answer-option");
        return optionInputs.item(index);
    }
    function drawOptions() {
        optionsContainer.replaceChildren();
        optionButtonContainer.replaceChildren();
        var _loop_1 = function (index) {
            var optionRow = createElement("div", "opt-edit");
            var correctRadio = document.createElement("input");
            correctRadio.type = "radio";
            correctRadio.name = "correct-answer";
            correctRadio.value = String(index);
            correctRadio.checked = correctAnswerIndex === index;
            correctRadio.title = "Правильный ответ";
            correctRadio.setAttribute("aria-label", "Правильный ответ " + (index + 1));
            correctRadio.addEventListener("change", function () {
                correctAnswerIndex = index;
                errorElement.textContent = "";
            });
            var optionInput = document.createElement("input");
            optionInput.type = "text";
            optionInput.className = "answer-option";
            optionInput.value = options[index];
            optionInput.placeholder = "Вариант " + (index + 1);
            optionInput.maxLength = 200;
            optionInput.setAttribute("aria-label", "Вариант ответа " + (index + 1));
            optionInput.addEventListener("input", function () {
                options[index] = optionInput.value;
                errorElement.textContent = "";
                optionInput.classList.remove("invalid");
            });
            optionRow.append(correctRadio, optionInput);
            if (options.length > 2) {
                var removeButton = createButton("✕", "icon");
                removeButton.title = "Убрать вариант";
                removeButton.setAttribute("aria-label", "Убрать вариант " + (index + 1));
                removeButton.addEventListener("click", function () {
                    var remainingOptions = [];
                    for (var optionIndex = 0; optionIndex < options.length; optionIndex++) {
                        if (optionIndex !== index) {
                            remainingOptions.push(options[optionIndex]);
                        }
                    }
                    options = remainingOptions;
                    if (correctAnswerIndex === index) {
                        correctAnswerIndex = null;
                    }
                    else if (correctAnswerIndex !== null &&
                        correctAnswerIndex > index) {
                        correctAnswerIndex--;
                    }
                    errorElement.textContent = "";
                    drawOptions();
                });
                optionRow.append(removeButton);
            }
            optionsContainer.append(optionRow);
        };
        for (var index = 0; index < options.length; index++) {
            _loop_1(index);
        }
        if (options.length < 4) {
            var addOptionButton = createButton("+ вариант", "btn sm");
            addOptionButton.addEventListener("click", function () {
                options.push("");
                errorElement.textContent = "";
                drawOptions();
                var newOptionInput = getOptionInput(options.length - 1);
                if (newOptionInput !== null) {
                    newOptionInput.focus();
                }
            });
            optionButtonContainer.append(addOptionButton);
        }
        else {
            optionButtonContainer.append(createElement("div", "hint", "Максимум 4 варианта."));
        }
    }
    function saveQuestion() {
        var cleanText = normalizeText(textInput.value);
        var cleanOptions = [];
        for (var _i = 0, options_2 = options; _i < options_2.length; _i++) {
            var option = options_2[_i];
            cleanOptions.push(normalizeText(option));
        }
        var correctIndex = -1;
        if (correctAnswerIndex !== null) {
            correctIndex = correctAnswerIndex;
        }
        var errorMessage = validateQuestion(cleanText, cleanOptions, correctIndex, subjectId, existingQuestion === null ? null : existingQuestion.id);
        if (errorMessage !== "") {
            if (errorMessage === "Заполните все варианты ответа." ||
                errorMessage === "Варианты ответа не должны повторяться.") {
                var invalidOptionIndex = -1;
                for (var index = 0; index < cleanOptions.length; index++) {
                    if (cleanOptions[index].length === 0) {
                        invalidOptionIndex = index;
                        break;
                    }
                    for (var previousIndex = 0; previousIndex < index; previousIndex++) {
                        if (cleanOptions[index].toLowerCase() ===
                            cleanOptions[previousIndex].toLowerCase()) {
                            invalidOptionIndex = index;
                            break;
                        }
                    }
                    if (invalidOptionIndex !== -1) {
                        break;
                    }
                }
                showError(getOptionInput(invalidOptionIndex), errorElement, errorMessage);
                return;
            }
            if (errorMessage === "Выберите номер правильного ответа.") {
                errorElement.textContent = errorMessage;
                var firstRadio = optionsContainer.querySelector('input[type="radio"]');
                if (firstRadio !== null) {
                    firstRadio.focus();
                }
                return;
            }
            showError(textInput, errorElement, errorMessage);
            return;
        }
        if (existingQuestion === null) {
            database.questions.push({
                id: createId(),
                subjectId: subjectId,
                text: cleanText,
                options: cleanOptions,
                correctIndex: correctIndex
            });
        }
        else {
            existingQuestion.text = cleanText;
            existingQuestion.options = cleanOptions;
            existingQuestion.correctIndex = correctIndex;
        }
        saveDatabase();
        modal.close();
        if (existingQuestion === null) {
            showToast("Вопрос добавлен.");
        }
        else {
            showToast("Вопрос обновлён.");
        }
        renderPage();
    }
    textInput.addEventListener("input", function () {
        characterCount.textContent = textInput.value.length + " / 500";
    });
    cancelButton.addEventListener("click", modal.close);
    saveButton.addEventListener("click", saveQuestion);
    buttons.append(cancelButton, saveButton);
    modal.content.append(textLabel, textInput, characterCount, optionsLabel, optionsContainer, optionButtonContainer, errorElement, buttons);
    drawOptions();
    textInput.focus();
}
function deleteQuestion(question) {
    showDeleteConfirmation("Удалить вопрос", "Вы уверены, что хотите удалить этот вопрос?", function () {
        var remainingQuestions = [];
        for (var _i = 0, _a = database.questions; _i < _a.length; _i++) {
            var savedQuestion = _a[_i];
            if (savedQuestion.id !== question.id) {
                remainingQuestions.push(savedQuestion);
            }
        }
        database.questions = remainingQuestions;
        saveDatabase();
        renderPage();
    });
}
function createQuestionCard(question, questionNumber) {
    var card = createElement("div", "q");
    var headingRow = createElement("div", "row between");
    headingRow.style.alignItems = "flex-start";
    var questionText = createElement("div", "q-text", questionNumber + ". " + question.text);
    var actions = createElement("div", "row");
    var editButton = createButton("Изменить", "btn sm");
    var deleteButton = createButton("Удалить", "btn sm danger");
    editButton.addEventListener("click", function () {
        createQuestion(question.subjectId, question);
    });
    deleteButton.addEventListener("click", function () {
        deleteQuestion(question);
    });
    actions.append(editButton, deleteButton);
    headingRow.append(questionText, actions);
    card.append(headingRow);
    for (var index = 0; index < question.options.length; index++) {
        var mark = "○ ";
        var className = "opt";
        if (index === question.correctIndex) {
            mark = "✓ ";
            className += " correct";
        }
        card.append(createElement("div", className, mark + question.options[index]));
    }
    return card;
}
function renderManagePage() {
    if (getSubjectById(activeSubjectId) === null) {
        activeSubjectId = null;
    }
    if (activeSubjectId === null && database.subjects.length > 0) {
        activeSubjectId = database.subjects[0].id;
    }
    var selectedSubject = getSubjectById(activeSubjectId);
    var title = createElement("h1", "", "Управление тестами");
    var description = createElement("p", "sub", "Добавляйте предметы и вопросы для тестов.");
    var grid = createElement("div", "grid");
    var subjectsCard = createElement("div", "card");
    var questionsCard = createElement("div", "card");
    var subjectList = createElement("div");
    subjectsCard.append(createElement("h3", "", "Предметы"));
    var _loop_2 = function (subject) {
        var questionCount = getQuestionsForSubject(subject.id).length;
        var subjectRow = createElement("div", "subject");
        var subjectLabel = createElement("span", "", subject.name + " · " + questionCount);
        var actions = createElement("span", "acts");
        var renameButton = createButton("⚙️", "icon");
        var deleteButton = createButton("🗑️", "icon");
        renameButton.title = "Переименовать предмет";
        deleteButton.title = "Удалить предмет";
        if (subject.id === activeSubjectId) {
            subjectRow.classList.add("active");
        }
        subjectRow.addEventListener("click", function () {
            activeSubjectId = subject.id;
            questionSearchText = "";
            renderPage();
        });
        renameButton.addEventListener("click", function (event) {
            event.stopPropagation();
            renameSubject(subject);
        });
        deleteButton.addEventListener("click", function (event) {
            event.stopPropagation();
            deleteSubject(subject);
        });
        actions.append(renameButton, deleteButton);
        subjectRow.append(subjectLabel, actions);
        subjectList.append(subjectRow);
    };
    for (var _i = 0, _a = database.subjects; _i < _a.length; _i++) {
        var subject = _a[_i];
        _loop_2(subject);
    }
    if (database.subjects.length === 0) {
        subjectList.append(createElement("div", "empty", "Пока нет предметов."));
    }
    var newSubjectRow = createElement("div", "row");
    newSubjectRow.style.marginTop = "14px";
    var newSubjectInput = document.createElement("input");
    newSubjectInput.type = "text";
    newSubjectInput.placeholder = "Название предмета";
    newSubjectInput.maxLength = 60;
    var addSubjectButton = createButton("+", "btn primary");
    var subjectError = createElement("div", "err");
    newSubjectRow.append(newSubjectInput, addSubjectButton);
    subjectsCard.append(subjectList, newSubjectRow, subjectError);
    addSubjectButton.addEventListener("click", function () {
        var subjectName = normalizeText(newSubjectInput.value);
        var errorMessage = validateSubjectName(subjectName);
        if (errorMessage !== "") {
            showError(newSubjectInput, subjectError, errorMessage);
            return;
        }
        createSubject(subjectName);
    });
    newSubjectInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            addSubjectButton.click();
        }
    });
    if (selectedSubject === null) {
        questionsCard.append(createElement("div", "empty", "Сначала создайте предмет."));
    }
    else {
        renderQuestionsForSubject(selectedSubject, questionsCard);
    }
    grid.append(subjectsCard, questionsCard);
    mainElement.replaceChildren(title, description, grid);
}
function renderQuestionsForSubject(subject, questionsCard) {
    var allQuestions = getQuestionsForSubject(subject.id);
    var headingRow = createElement("div", "row between wrap");
    headingRow.style.marginBottom = "10px";
    var heading = createElement("h3", "", subject.name);
    heading.style.margin = "0";
    var addQuestionButton = createButton("+ Вопрос", "btn primary");
    addQuestionButton.addEventListener("click", function () {
        createQuestion(subject.id, null);
    });
    headingRow.append(heading, addQuestionButton);
    var shuffleText = "Перемешивание выключено";
    if (subject.shuffle) {
        shuffleText = "Перемешивание включено";
    }
    var subjectInfo = createElement("div", "row wrap");
    subjectInfo.style.marginBottom = "14px";
    var questionCount = createElement("span", "pill", allQuestions.length + " вопросов");
    var shuffleStatus = createElement("span", "pill", shuffleText);
    var duration = formatTime(getTestTimeInSeconds(allQuestions.length));
    var timeStatus = createElement("span", "pill", "Время теста: " + duration);
    subjectInfo.append(questionCount, shuffleStatus, timeStatus);
    questionsCard.append(headingRow, subjectInfo);
    var questionList = createElement("div");
    questionList.id = "q-list";
    function showQuestions(searchText) {
        questionList.replaceChildren();
        var cleanSearchText = searchText.toLowerCase();
        var visibleQuestionCount = 0;
        for (var index = 0; index < allQuestions.length; index++) {
            var question = allQuestions[index];
            var questionText = question.text.toLowerCase();
            if (questionText.indexOf(cleanSearchText) === -1) {
                continue;
            }
            questionList.append(createQuestionCard(question, index + 1));
            visibleQuestionCount++;
        }
        if (visibleQuestionCount === 0) {
            var emptyText = "Вопросов пока нет.";
            if (allQuestions.length > 0) {
                emptyText = "Поиск не нашёл вопросов.";
            }
            questionList.append(createElement("div", "empty", emptyText));
        }
    }
    questionsCard.append(questionList);
    showQuestions(questionSearchText);
}
function getAvailableSubjects() {
    var availableSubjects = [];
    for (var _i = 0, _a = database.subjects; _i < _a.length; _i++) {
        var subject = _a[_i];
        if (getQuestionsForSubject(subject.id).length > 0) {
            availableSubjects.push(subject);
        }
    }
    return availableSubjects;
}
function updateTestSubjectInfo(subjectSelect, infoElement) {
    var subject = getSubjectById(subjectSelect.value);
    if (subject === null) {
        infoElement.textContent = "";
        return;
    }
    var questionCount = getQuestionsForSubject(subject.id).length;
    var testTime = formatTime(getTestTimeInSeconds(questionCount));
    infoElement.textContent =
        questionCount + " вопросов · время теста: " + testTime;
}
function renderTestStart() {
    var availableSubjects = getAvailableSubjects();
    var title = createElement("h1", "", "Пройти тест");
    var description = createElement("p", "sub", "Введите имя и выберите предмет.");
    var startCard = createElement("div", "card start");
    var nameLabel = createElement("label", "lbl", "Ваше имя");
    var nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.maxLength = 40;
    nameInput.placeholder = "Например, Арман";
    if (testState.stage === "start") {
        nameInput.value = testState.name;
    }
    var subjectLabel = createElement("label", "lbl", "Предмет");
    var subjectSelect = document.createElement("select");
    var infoElement = createElement("div", "hint");
    var errorElement = createElement("div", "err");
    var startButton = createButton("Начать тест", "btn primary");
    startButton.style.width = "100%";
    for (var _i = 0, availableSubjects_1 = availableSubjects; _i < availableSubjects_1.length; _i++) {
        var subject = availableSubjects_1[_i];
        var option = document.createElement("option");
        option.value = subject.id;
        option.textContent = subject.name;
        subjectSelect.append(option);
    }
    if (availableSubjects.length === 0) {
        var emptyOption = document.createElement("option");
        emptyOption.textContent = "Нет предметов с вопросами";
        subjectSelect.append(emptyOption);
        subjectSelect.disabled = true;
        startButton.disabled = true;
    }
    else {
        var selectedSubjectId = availableSubjects[0].id;
        if (testState.stage === "start") {
            for (var _a = 0, availableSubjects_2 = availableSubjects; _a < availableSubjects_2.length; _a++) {
                var subject = availableSubjects_2[_a];
                if (subject.id === testState.subjectId) {
                    selectedSubjectId = subject.id;
                    break;
                }
            }
        }
        subjectSelect.value = selectedSubjectId;
        updateTestSubjectInfo(subjectSelect, infoElement);
    }
    nameInput.addEventListener("input", function () {
        if (testState.stage === "start") {
            testState.name = nameInput.value;
        }
    });
    subjectSelect.addEventListener("change", function () {
        updateTestSubjectInfo(subjectSelect, infoElement);
        if (testState.stage === "start") {
            testState.subjectId = subjectSelect.value;
        }
    });
    startButton.addEventListener("click", function () {
        startTest(nameInput, subjectSelect, errorElement);
    });
    nameInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            startButton.click();
        }
    });
    startCard.append(nameLabel, nameInput, subjectLabel, subjectSelect, infoElement, errorElement, startButton);
    mainElement.replaceChildren(title, description, startCard);
}
function prepareQuestionsForTest(questions, shuffleAnswers) {
    var testQuestions = [];
    for (var _i = 0, questions_1 = questions; _i < questions_1.length; _i++) {
        var question = questions_1[_i];
        var questionCopy = {
            id: question.id,
            subjectId: question.subjectId,
            text: question.text,
            options: [],
            correctIndex: question.correctIndex
        };
        for (var _a = 0, _b = question.options; _a < _b.length; _a++) {
            var option = _b[_a];
            questionCopy.options.push(option);
        }
        if (shuffleAnswers) {
            var optionIndexes = [];
            for (var index = 0; index < question.options.length; index++) {
                optionIndexes.push(index);
            }
            var shuffledIndexes = shuffleItems(optionIndexes);
            var shuffledOptions = [];
            var newCorrectIndex = 0;
            for (var index = 0; index < shuffledIndexes.length; index++) {
                var oldIndex = shuffledIndexes[index];
                shuffledOptions.push(question.options[oldIndex]);
                if (oldIndex === question.correctIndex) {
                    newCorrectIndex = index;
                }
            }
            questionCopy.options = shuffledOptions;
            questionCopy.correctIndex = newCorrectIndex;
        }
        testQuestions.push(questionCopy);
    }
    if (shuffleAnswers) {
        return shuffleItems(testQuestions);
    }
    return testQuestions;
}
function startTest(nameInput, subjectSelect, errorElement) {
    var studentName = normalizeText(nameInput.value);
    var nameError = validateStudentName(studentName);
    if (nameError !== "") {
        showError(nameInput, errorElement, nameError);
        return;
    }
    var subject = getSubjectById(subjectSelect.value);
    if (subject === null) {
        showError(subjectSelect, errorElement, "Выберите предмет.");
        return;
    }
    var subjectQuestions = getQuestionsForSubject(subject.id);
    if (subjectQuestions.length === 0) {
        showError(subjectSelect, errorElement, "В этом предмете нет вопросов.");
        return;
    }
    var testQuestions = prepareQuestionsForTest(subjectQuestions, subject.shuffle);
    var answers = [];
    for (var index = 0; index < testQuestions.length; index++) {
        answers.push(null);
    }
    var startTime = getCurrentTime();
    var testLengthInMilliseconds = getTestTimeInSeconds(testQuestions.length) * 1000;
    testState = {
        stage: "run",
        name: studentName,
        subjectId: subject.id,
        questions: testQuestions,
        answers: answers,
        questionIndex: 0,
        startedAt: startTime,
        deadline: startTime + testLengthInMilliseconds
    };
    startTimer();
    currentPage = "test";
    renderPage();
}
function startTimer() {
    stopTimer();
    timerId = window.setInterval(updateTimer, 1000);
}
function stopTimer() {
    if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
    }
}
function updateTimer() {
    if (testState.stage !== "run") {
        stopTimer();
        return;
    }
    var secondsLeft = getSecondsLeft(testState.deadline);
    var timerElement = document.querySelector("#timer");
    if (timerElement !== null) {
        timerElement.textContent = "⏱ " + formatTime(secondsLeft);
        timerElement.classList.toggle("low", secondsLeft <= 30);
    }
    if (secondsLeft === 0) {
        finishTest(true);
    }
}
function renderTestPage() {
    if (testState.stage === "start") {
        renderTestStart();
        return;
    }
    if (testState.stage === "run") {
        renderRunningTest();
        return;
    }
    renderTestResult();
}
function countAnsweredQuestions(answers) {
    var answeredCount = 0;
    for (var _i = 0, answers_1 = answers; _i < answers_1.length; _i++) {
        var answer = answers_1[_i];
        if (answer !== null) {
            answeredCount++;
        }
    }
    return answeredCount;
}
function renderRunningTest() {
    if (testState.stage !== "run") {
        return;
    }
    var currentTest = testState;
    var questions = currentTest.questions;
    var answers = currentTest.answers;
    var questionIndex = currentTest.questionIndex;
    var currentQuestion = questions[questionIndex];
    var answeredCount = countAnsweredQuestions(answers);
    var progressPercent = (answeredCount / questions.length) * 100;
    var secondsLeft = getSecondsLeft(currentTest.deadline);
    var testPage = createElement("div", "test-wrap");
    var headerRow = createElement("div", "row between wrap");
    var studentLabel = currentTest.name + " · " + getSubjectName(currentTest.subjectId);
    var studentInfo = createElement("span", "sub", studentLabel);
    studentInfo.style.margin = "0";
    var timerAndCount = createElement("div", "row");
    var timer = createElement("span", "timer", "⏱ " + formatTime(secondsLeft));
    timer.id = "timer";
    timer.title = "Оставшееся время на весь тест";
    var questionCount = createElement("b", "", questionIndex + 1 + " / " + questions.length);
    timerAndCount.append(timer, questionCount);
    headerRow.append(studentInfo, timerAndCount);
    var progress = createElement("div", "progress");
    var progressBar = document.createElement("span");
    progressBar.style.width = progressPercent + "%";
    progress.append(progressBar);
    var questionCard = createElement("div", "card");
    questionCard.append(createElement("p", "big", currentQuestion.text));
    var _loop_3 = function (optionIndex) {
        var optionLabel = createElement("label", "choice");
        var answerInput = document.createElement("input");
        answerInput.type = "radio";
        answerInput.name = "answer";
        answerInput.value = String(optionIndex);
        answerInput.checked = answers[questionIndex] === optionIndex;
        if (answerInput.checked) {
            optionLabel.classList.add("sel");
        }
        answerInput.addEventListener("change", function () {
            if (testState.stage === "run") {
                testState.answers[questionIndex] = optionIndex;
                renderTestPage();
            }
        });
        optionLabel.append(answerInput, document.createTextNode(" " + currentQuestion.options[optionIndex]));
        questionCard.append(optionLabel);
    };
    for (var optionIndex = 0; optionIndex < currentQuestion.options.length; optionIndex++) {
        _loop_3(optionIndex);
    }
    var navigationRow = createElement("div", "row between");
    navigationRow.style.marginTop = "16px";
    var previousButton = createButton("← Назад");
    previousButton.disabled = questionIndex === 0;
    previousButton.addEventListener("click", function () {
        if (testState.stage === "run" && testState.questionIndex > 0) {
            testState.questionIndex--;
            renderTestPage();
        }
    });
    var finishButton = createButton("Завершить", "btn primary");
    finishButton.addEventListener("click", function () {
        var unansweredCount = 0;
        for (var _i = 0, answers_2 = answers; _i < answers_2.length; _i++) {
            var answer = answers_2[_i];
            if (answer === null) {
                unansweredCount++;
            }
        }
        if (unansweredCount > 0 &&
            !window.confirm("Остались вопросы без ответа: " + unansweredCount + ". Завершить тест?")) {
            return;
        }
        finishTest(false);
    });
    var questionButtons = createElement("div", "row");
    var nextButton = createButton("Далее →", "btn primary");
    nextButton.disabled = questionIndex === questions.length - 1;
    nextButton.addEventListener("click", function () {
        if (testState.stage === "run" &&
            testState.questionIndex < testState.questions.length - 1) {
            testState.questionIndex++;
            renderTestPage();
        }
    });
    questionButtons.append(finishButton, nextButton);
    navigationRow.append(previousButton, questionButtons);
    var questionDots = createElement("div", "dots");
    var _loop_4 = function (index) {
        var dot = createButton(String(index + 1), "dot");
        if (answers[index] !== null) {
            dot.classList.add("done");
        }
        if (index === questionIndex) {
            dot.classList.add("cur");
        }
        dot.addEventListener("click", function () {
            if (testState.stage === "run") {
                testState.questionIndex = index;
                renderTestPage();
            }
        });
        questionDots.append(dot);
    };
    for (var index = 0; index < questions.length; index++) {
        _loop_4(index);
    }
    var abortRow = createElement("div", "row end");
    abortRow.style.marginTop = "12px";
    var abortButton = createButton("Прервать тест", "btn sm danger");
    abortButton.addEventListener("click", abortTest);
    abortRow.append(abortButton);
    questionCard.append(navigationRow, questionDots);
    testPage.append(headerRow, progress, questionCard, abortRow);
    mainElement.replaceChildren(testPage);
}
function abortTest() {
    if (!window.confirm("Прервать тест? Результат не будет сохранён.")) {
        return;
    }
    stopTimer();
    resetTest();
    renderPage();
}
function finishTest(timedOut) {
    if (testState.stage !== "run") {
        return;
    }
    var currentTest = testState;
    var score = 0;
    for (var index = 0; index < currentTest.questions.length; index++) {
        var question = currentTest.questions[index];
        if (currentTest.answers[index] === question.correctIndex) {
            score++;
        }
    }
    var duration = Math.round((getCurrentTime() - currentTest.startedAt) / 1000);
    if (duration < 0) {
        duration = 0;
    }
    stopTimer();
    testState = {
        stage: "result",
        name: currentTest.name,
        subjectId: currentTest.subjectId,
        questions: currentTest.questions,
        answers: currentTest.answers,
        score: score,
        duration: duration,
        timedOut: timedOut
    };
    renderPage();
}
function renderTestResult() {
    if (testState.stage !== "result") {
        return;
    }
    var result = testState;
    var totalQuestions = result.questions.length;
    var percent = Math.round((result.score / totalQuestions) * 100);
    var resultText = "Тест не сдан.";
    var resultColor = "#d63c3c";
    if (percent >= PASS_PERCENT) {
        resultText = "Тест сдан!";
        resultColor = "#1a9b5b";
    }
    var resultPage = createElement("div", "test-wrap");
    var resultCard = createElement("div", "card");
    resultCard.style.textAlign = "center";
    resultCard.style.marginBottom = "20px";
    var studentLabel = result.name + " · " + getSubjectName(result.subjectId);
    var studentInfo = createElement("div", "sub", studentLabel);
    studentInfo.style.margin = "0";
    var scoreElement = createElement("div", "score", percent + "%");
    scoreElement.style.color = resultColor;
    var scoreText = createElement("div", "", "Правильных ответов: " +
        result.score +
        " из " +
        totalQuestions +
        ". " +
        resultText);
    var timeText = "Время: " + formatTime(result.duration);
    if (result.timedOut) {
        timeText += " (время вышло)";
    }
    var timeElement = createElement("div", "hint", timeText);
    var homeButton = createButton("К списку тестов", "btn primary");
    homeButton.addEventListener("click", function () {
        resetTest();
        currentPage = "test";
        renderPage();
    });
    resultCard.append(studentInfo, scoreElement, scoreText, timeElement, homeButton);
    resultPage.append(resultCard, createElement("h3", "", "Разбор ответов"));
    var reviewList = createElement("div");
    for (var index = 0; index < result.questions.length; index++) {
        var question = result.questions[index];
        var isCorrect = result.answers[index] === question.correctIndex;
        var reviewClass = "review bad";
        var mark = "✗";
        if (isCorrect) {
            reviewClass = "review ok";
            mark = "✓";
        }
        var reviewItem = createElement("div", reviewClass);
        var questionTitle = createElement("b", "t", mark + " " + (index + 1) + ". " + question.text);
        var studentAnswer = result.answers[index];
        var studentAnswerText = "нет ответа";
        if (studentAnswer !== null) {
            studentAnswerText = question.options[studentAnswer];
        }
        var studentAnswerLine = createElement("div", "", "Ваш ответ: " + studentAnswerText);
        reviewItem.append(questionTitle, studentAnswerLine);
        if (!isCorrect) {
            var correctAnswerLine = createElement("div", "", "Правильный ответ: " + question.options[question.correctIndex]);
            reviewItem.append(correctAnswerLine);
        }
        reviewList.append(reviewItem);
    }
    resultPage.append(reviewList);
    mainElement.replaceChildren(resultPage);
}
function resetTest() {
    var name = testState.name;
    var subjectId = testState.subjectId;
    testState = {
        stage: "start",
        name: name,
        subjectId: subjectId
    };
}
function openPage(nextPage) {
    if (testState.stage === "run" && nextPage === "crud") {
        if (!window.confirm("Прервать тест? Результат не будет сохранён.")) {
            return;
        }
        stopTimer();
        resetTest();
    }
    if (testState.stage === "result" && nextPage === "test") {
        resetTest();
    }
    currentPage = nextPage;
    renderPage();
}
function initializeApp() {
    database = loadDatabase();
    if (database.subjects.length > 0) {
        activeSubjectId = database.subjects[0].id;
    }
    saveDatabase();
    var navigationButtons = document.querySelectorAll(".nav-btn");
    var _loop_5 = function (button) {
        button.addEventListener("click", function () {
            var pageName = button.dataset.page;
            if (pageName === "crud" || pageName === "test") {
                openPage(pageName);
            }
        });
    };
    for (var _i = 0, navigationButtons_1 = navigationButtons; _i < navigationButtons_1.length; _i++) {
        var button = navigationButtons_1[_i];
        _loop_5(button);
    }
    renderPage();
}
initializeApp();
