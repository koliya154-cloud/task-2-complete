type PageName = "crud" | "test";

type Subject = {
  id: string;
  name: string;
  shuffle: boolean;
};

type Question = {
  id: string;
  subjectId: string;
  text: string;
  options: string[];
  correctIndex: number;
};

type Database = {
  subjects: Subject[];
  questions: Question[];
};

type StartTest = {
  stage: "start";
  name: string;
  subjectId: string | null;
};

type RunningTest = {
  stage: "run";
  name: string;
  subjectId: string;
  questions: Question[];
  answers: (number | null)[];
  questionIndex: number;
  startedAt: number;
  deadline: number;
};

type FinishedTest = {
  stage: "result";
  name: string;
  subjectId: string;
  questions: Question[];
  answers: (number | null)[];
  score: number;
  duration: number;
  timedOut: boolean;
};

type TestState = StartTest | RunningTest | FinishedTest;
type DataRecord = { [key: string]: unknown };

const DATABASE_KEY = "test-platform-v5";
const PASS_PERCENT = 70;
const SECONDS_PER_QUESTION = 60;

function getRequiredElement(id: string): HTMLElement {
  const element = document.getElementById(id);

  if (element === null) {
    throw new Error("Не найден элемент страницы: " + id);
  }

  return element;
}

const mainElement = getRequiredElement("main");
const footerElement = getRequiredElement("side-foot");

let database: Database = {
  subjects: [],
  questions: [],
};
let currentPage: PageName = "crud";
let activeSubjectId: string | null = null;
let questionSearchText = "";
let testState: TestState = {
  stage: "start",
  name: "",
  subjectId: null,
};
let timerId: number | null = null;
let storageIsAvailable = true;

function getCurrentTime(): number {
  return new Date().getTime();
}

function createId(): string {
  const randomNumber = Math.floor(Math.random() * 2000000000);
  return getCurrentTime() + "-" + randomNumber;
}

function createSampleDatabase(): Database {
  const mathId = createId();
  const historyId = createId();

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
        correctIndex: 1,
      },
      {
        id: createId(),
        subjectId: mathId,
        text: "Корень из 144?",
        options: ["12", "14", "11"],
        correctIndex: 0,
      },
      {
        id: createId(),
        subjectId: mathId,
        text: "Чему равна сумма углов треугольника?",
        options: ["90°", "360°", "180°"],
        correctIndex: 2,
      },
      {
        id: createId(),
        subjectId: historyId,
        text: "В каком году началась Вторая мировая война?",
        options: ["1939", "1941", "1914", "1945"],
        correctIndex: 0,
      },
      {
        id: createId(),
        subjectId: historyId,
        text: "Столица государства Амира Темура?",
        options: ["Бухара", "Самарканд", "Хива"],
        correctIndex: 1,
      },
    ],
  };
}

function isRecord(value: unknown): value is DataRecord {
  return typeof value === "object" && value !== null;
}

function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function isSubject(value: unknown): value is Subject {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    value.id.trim() !== "" &&
    typeof value.name === "string" &&
    value.name.trim() !== "" &&
    typeof value.shuffle === "boolean"
  );
}

function isQuestion(value: unknown, subjects: Subject[]): value is Question {
  if (!isRecord(value)) {
    return false;
  }

  if (
    typeof value.id !== "string" ||
    value.id.trim() === "" ||
    typeof value.subjectId !== "string" ||
    typeof value.text !== "string" ||
    normalizeText(value.text) === ""
  ) {
    return false;
  }

  let subjectExists = false;
  for (const subject of subjects) {
    if (subject.id === value.subjectId) {
      subjectExists = true;
      break;
    }
  }

  if (!subjectExists || !isUnknownArray(value.options)) {
    return false;
  }

  const options = value.options;
  if (options.length < 2 || options.length > 4) {
    return false;
  }

  const cleanOptions: string[] = [];
  for (const option of options) {
    if (typeof option !== "string" || normalizeText(option) === "") {
      return false;
    }

    cleanOptions.push(option);
  }

  if (
    typeof value.correctIndex !== "number" ||
    !Number.isInteger(value.correctIndex) ||
    value.correctIndex < 0 ||
    value.correctIndex >= cleanOptions.length
  ) {
    return false;
  }

  return true;
}

function loadDatabase(): Database {
  let savedText: string | null;

  try {
    savedText = localStorage.getItem(DATABASE_KEY);
  } catch (error) {
    console.error("Не удалось прочитать данные из браузера.", error);
    return createSampleDatabase();
  }

  if (savedText === null) {
    return createSampleDatabase();
  }

  let savedData: unknown;
  try {
    savedData = JSON.parse(savedText);
  } catch (error) {
    console.error("Сохранённые данные повреждены.", error);
    return createSampleDatabase();
  }

  if (!isRecord(savedData)) {
    console.warn("Сохранённые данные имеют неверный формат.");
    return createSampleDatabase();
  }

  if (
    !isUnknownArray(savedData.subjects) ||
    !isUnknownArray(savedData.questions)
  ) {
    console.warn("В сохранённых данных не найдены предметы или вопросы.");
    return createSampleDatabase();
  }

  const subjects: Subject[] = [];
  for (const savedSubject of savedData.subjects) {
    if (isSubject(savedSubject)) {
      subjects.push(savedSubject);
    }
  }

  const questions: Question[] = [];
  for (const savedQuestion of savedData.questions) {
    if (isQuestion(savedQuestion, subjects)) {
      questions.push(savedQuestion);
    }
  }

  return { subjects, questions };
}

function saveDatabase(): void {
  try {
    localStorage.setItem(DATABASE_KEY, JSON.stringify(database));
    storageIsAvailable = true;
  } catch (error) {
    if (storageIsAvailable) {
      console.error("Не удалось сохранить данные.", error);
      showToast("Не удалось сохранить данные в браузере.");
    }

    storageIsAvailable = false;
  }
}

function createElement(
  tagName: string,
  className = "",
  text = "",
): HTMLElement {
  const element = document.createElement(tagName);

  if (className !== "") {
    element.className = className;
  }

  element.textContent = text;
  return element;
}

function createButton(text: string, className = "btn"): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = text;
  return button;
}

function getSubjectById(subjectId: string | null): Subject | null {
  if (subjectId === null) {
    return null;
  }

  for (const subject of database.subjects) {
    if (subject.id === subjectId) {
      return subject;
    }
  }

  return null;
}

function getSubjectName(subjectId: string): string {
  const subject = getSubjectById(subjectId);
  if (subject === null) {
    return "Удалённый предмет";
  }

  return subject.name;
}

function getQuestionsForSubject(subjectId: string): Question[] {
  const questions: Question[] = [];

  for (const question of database.questions) {
    if (question.subjectId === subjectId) {
      questions.push(question);
    }
  }

  return questions;
}

function shuffleItems<T>(items: T[]): T[] {
  const shuffledItems: T[] = [];
  for (const item of items) {
    shuffledItems.push(item);
  }

  for (let index = shuffledItems.length - 1; index > 0; index--) {
    const possibleIndexCount = index + 1;
    const randomPosition = Math.random() * possibleIndexCount;
    const randomIndex = Math.floor(randomPosition);
    const currentItem = shuffledItems[index];

    shuffledItems[index] = shuffledItems[randomIndex];
    shuffledItems[randomIndex] = currentItem;
  }

  return shuffledItems;
}

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const leftoverSeconds = seconds % 60;
  let minuteText = String(minutes);
  let secondText = String(leftoverSeconds);

  if (minutes < 10) {
    minuteText = "0" + minuteText;
  }

  if (leftoverSeconds < 10) {
    secondText = "0" + secondText;
  }

  return minuteText + ":" + secondText;
}

function getTestTimeInSeconds(questionCount: number): number {
  return questionCount * SECONDS_PER_QUESTION;
}

function getSecondsLeft(deadline: number): number {
  const millisecondsLeft = deadline - getCurrentTime();
  const secondsLeft = Math.ceil(millisecondsLeft / 1000);

  if (secondsLeft < 0) {
    return 0;
  }

  return secondsLeft;
}

function containsLetter(text: string): boolean {
  for (const character of text) {
    const lowercaseCharacter = character.toLowerCase();
    const uppercaseCharacter = character.toUpperCase();

    if (lowercaseCharacter !== uppercaseCharacter) {
      return true;
    }
  }

  return false;
}

function normalizeText(text: string): string {
  const trimmedText = text.trim();
  let normalizedText = "";
  let previousCharacterWasSpace = false;

  for (const character of trimmedText) {
    const isSpace = character.trim() === "";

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

function validateSubjectName(
  name: string,
  exceptSubjectId: string | null = null,
): string {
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

  for (const subject of database.subjects) {
    const isTheSameSubject = subject.id === exceptSubjectId;
    const hasSameName = subject.name.toLowerCase() === name.toLowerCase();

    if (!isTheSameSubject && hasSameName) {
      return "Предмет с таким названием уже есть.";
    }
  }

  return "";
}

function validateStudentName(name: string): string {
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

function validateQuestion(
  text: string,
  options: string[],
  correctIndex: number,
  subjectId: string,
  exceptQuestionId: string | null = null,
): string {
  if (text.length < 3) {
    return "Текст вопроса должен содержать хотя бы 3 символа.";
  }

  if (options.length < 2 || options.length > 4) {
    return "У вопроса должно быть от 2 до 4 вариантов.";
  }

  for (let index = 0; index < options.length; index++) {
    if (options[index].length === 0) {
      return "Заполните все варианты ответа.";
    }

    for (let previousIndex = 0; previousIndex < index; previousIndex++) {
      const currentOption = options[index].toLowerCase();
      const previousOption = options[previousIndex].toLowerCase();

      if (currentOption === previousOption) {
        return "Варианты ответа не должны повторяться.";
      }
    }
  }

  if (
    !Number.isInteger(correctIndex) ||
    correctIndex < 0 ||
    correctIndex >= options.length
  ) {
    return "Выберите номер правильного ответа.";
  }

  for (const question of database.questions) {
    const belongsToSameSubject = question.subjectId === subjectId;
    const isTheSameQuestion = question.id === exceptQuestionId;
    const hasSameText = question.text.toLowerCase() === text.toLowerCase();

    if (belongsToSameSubject && !isTheSameQuestion && hasSameText) {
      return "Такой вопрос в этом предмете уже есть.";
    }
  }

  return "";
}

function showToast(message: string): void {
  const toast = createElement("div", "toast", message);
  document.body.append(toast);

  window.setTimeout(() => {
    toast.remove();
  }, 2500);
}

function showError(
  input: HTMLElement | null,
  errorElement: HTMLElement,
  message: string,
): void {
  errorElement.textContent = message;

  if (input === null) {
    return;
  }

  input.classList.add("invalid");
  input.focus();
  const errorInput = input;

  function clearError(): void {
    errorInput.classList.remove("invalid");
    errorElement.textContent = "";
    errorInput.removeEventListener("input", clearError);
    errorInput.removeEventListener("change", clearError);
  }

  errorInput.addEventListener("input", clearError);
  errorInput.addEventListener("change", clearError);
}

function renderPage(): void {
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

function updateNavigationButtons(): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>(".nav-btn");

  for (const button of buttons) {
    button.classList.toggle("active", button.dataset.page === currentPage);
  }
}

function createSubject(subjectName: string): void {
  const cleanName = normalizeText(subjectName);
  const errorMessage = validateSubjectName(cleanName);

  if (errorMessage !== "") {
    showToast(errorMessage);
    return;
  }

  const newSubject: Subject = {
    id: createId(),
    name: cleanName,
    shuffle: false,
  };

  database.subjects.push(newSubject);
  activeSubjectId = newSubject.id;
  saveDatabase();
  renderPage();
}

function openModal(
  title: string,
  isSmall = false,
): { content: HTMLElement; close: () => void } {
  const overlay = createElement("div", "modal-bg");
  const content = createElement("div", isSmall ? "modal small" : "modal");
  content.setAttribute("role", "dialog");
  content.setAttribute("aria-modal", "true");
  content.append(createElement("h3", "", title));
  overlay.append(content);
  document.body.append(overlay);

  function close(): void {
    overlay.remove();
    document.removeEventListener("keydown", closeOnEscape);
  }

  function closeOnEscape(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      close();
    }
  }

  document.addEventListener("keydown", closeOnEscape);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) {
      close();
    }
  });

  return { content, close };
}

function showDeleteConfirmation(
  title: string,
  message: string,
  onDelete: () => void,
): void {
  const modal = openModal(title, true);
  const messageElement = createElement("p", "", message);
  const buttons = createElement("div", "row end");
  const cancelButton = createButton("Отмена");
  const deleteButton = createButton("Удалить", "btn danger-fill");

  cancelButton.addEventListener("click", modal.close);
  deleteButton.addEventListener("click", () => {
    modal.close();
    onDelete();
  });

  buttons.append(cancelButton, deleteButton);
  modal.content.append(messageElement, buttons);
  deleteButton.focus();
}

function renameSubject(subject: Subject): void {
  const modal = openModal("Настройки предмета", true);
  const nameLabel = createElement("label", "lbl", "Название");
  nameLabel.setAttribute("for", "subject-name");

  const nameInput = document.createElement("input");
  nameInput.id = "subject-name";
  nameInput.type = "text";
  nameInput.maxLength = 60;
  nameInput.value = subject.name;

  const shuffleLabel = document.createElement("label");
  shuffleLabel.className = "check";
  const shuffleInput = document.createElement("input");
  shuffleInput.type = "checkbox";
  shuffleInput.checked = subject.shuffle;
  shuffleLabel.append(
    shuffleInput,
    document.createTextNode(" Перемешивать вопросы и варианты"),
  );

  const errorElement = createElement("div", "err");
  const buttons = createElement("div", "row end");
  const cancelButton = createButton("Отмена");
  const saveButton = createButton("Сохранить", "btn primary");

  function saveSettings(): void {
    const newName = normalizeText(nameInput.value);
    const errorMessage = validateSubjectName(newName, subject.id);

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
  nameInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      saveSettings();
    }
  });

  buttons.append(cancelButton, saveButton);
  modal.content.append(nameLabel, nameInput, shuffleLabel, errorElement, buttons);
  nameInput.focus();
}

function deleteSubject(subject: Subject): void {
  const questionCount = getQuestionsForSubject(subject.id).length;
  let message = "Удалить предмет «" + subject.name + "»?";

  if (questionCount > 0) {
    message += " Вместе с ним будут удалены вопросы: " + questionCount + ".";
  }

  showDeleteConfirmation("Удалить предмет", message, () => {
    const remainingSubjects: Subject[] = [];
    for (const savedSubject of database.subjects) {
      if (savedSubject.id !== subject.id) {
        remainingSubjects.push(savedSubject);
      }
    }

    const remainingQuestions: Question[] = [];
    for (const question of database.questions) {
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

function createQuestion(
  subjectId: string,
  existingQuestion: Question | null,
): void {
  const title = existingQuestion === null ? "Новый вопрос" : "Редактировать вопрос";
  const modal = openModal(title);
  const textLabel = createElement("label", "lbl", "Текст вопроса");
  textLabel.setAttribute("for", "question-text");

  const textInput = document.createElement("textarea");
  textInput.id = "question-text";
  textInput.maxLength = 500;

  let options: string[] = ["", ""];
  let correctAnswerIndex: number | null = null;

  if (existingQuestion !== null) {
    textInput.value = existingQuestion.text;
    options = [];

    for (const option of existingQuestion.options) {
      options.push(option);
    }

    correctAnswerIndex = existingQuestion.correctIndex;
  }

  const characterCount = createElement("div", "counter");
  characterCount.textContent = textInput.value.length + " / 500";
  const optionsLabel = createElement(
    "label",
    "lbl",
    "Варианты ответа (отметьте правильный)",
  );
  const optionsContainer = createElement("div");
  const optionButtonContainer = createElement("div");
  const errorElement = createElement("div", "err");
  const buttons = createElement("div", "row end");
  const cancelButton = createButton("Отмена");
  const saveButton = createButton("Сохранить", "btn primary");

  function getOptionInput(index: number): HTMLInputElement | null {
    const optionInputs =
      optionsContainer.querySelectorAll<HTMLInputElement>(".answer-option");
    return optionInputs.item(index);
  }

  function drawOptions(): void {
    optionsContainer.replaceChildren();
    optionButtonContainer.replaceChildren();

    for (let index = 0; index < options.length; index++) {
      const optionRow = createElement("div", "opt-edit");
      const correctRadio = document.createElement("input");
      correctRadio.type = "radio";
      correctRadio.name = "correct-answer";
      correctRadio.value = String(index);
      correctRadio.checked = correctAnswerIndex === index;
      correctRadio.title = "Правильный ответ";
      correctRadio.setAttribute("aria-label", "Правильный ответ " + (index + 1));
      correctRadio.addEventListener("change", () => {
        correctAnswerIndex = index;
        errorElement.textContent = "";
      });

      const optionInput = document.createElement("input");
      optionInput.type = "text";
      optionInput.className = "answer-option";
      optionInput.value = options[index];
      optionInput.placeholder = "Вариант " + (index + 1);
      optionInput.maxLength = 200;
      optionInput.setAttribute("aria-label", "Вариант ответа " + (index + 1));
      optionInput.addEventListener("input", () => {
        options[index] = optionInput.value;
        errorElement.textContent = "";
        optionInput.classList.remove("invalid");
      });

      optionRow.append(correctRadio, optionInput);

      if (options.length > 2) {
        const removeButton = createButton("✕", "icon");
        removeButton.title = "Убрать вариант";
        removeButton.setAttribute("aria-label", "Убрать вариант " + (index + 1));
        removeButton.addEventListener("click", () => {
          const remainingOptions: string[] = [];
          for (let optionIndex = 0; optionIndex < options.length; optionIndex++) {
            if (optionIndex !== index) {
              remainingOptions.push(options[optionIndex]);
            }
          }

          options = remainingOptions;

          if (correctAnswerIndex === index) {
            correctAnswerIndex = null;
          } else if (
            correctAnswerIndex !== null &&
            correctAnswerIndex > index
          ) {
            correctAnswerIndex--;
          }

          errorElement.textContent = "";
          drawOptions();
        });
        optionRow.append(removeButton);
      }

      optionsContainer.append(optionRow);
    }

    if (options.length < 4) {
      const addOptionButton = createButton("+ вариант", "btn sm");
      addOptionButton.addEventListener("click", () => {
        options.push("");
        errorElement.textContent = "";
        drawOptions();
        const newOptionInput = getOptionInput(options.length - 1);
        if (newOptionInput !== null) {
          newOptionInput.focus();
        }
      });
      optionButtonContainer.append(addOptionButton);
    } else {
      optionButtonContainer.append(
        createElement("div", "hint", "Максимум 4 варианта."),
      );
    }
  }

  function saveQuestion(): void {
    const cleanText = normalizeText(textInput.value);
    const cleanOptions: string[] = [];

    for (const option of options) {
      cleanOptions.push(normalizeText(option));
    }

    let correctIndex = -1;
    if (correctAnswerIndex !== null) {
      correctIndex = correctAnswerIndex;
    }

    const errorMessage = validateQuestion(
      cleanText,
      cleanOptions,
      correctIndex,
      subjectId,
      existingQuestion === null ? null : existingQuestion.id,
    );

    if (errorMessage !== "") {
      if (
        errorMessage === "Заполните все варианты ответа." ||
        errorMessage === "Варианты ответа не должны повторяться."
      ) {
        let invalidOptionIndex = -1;

        for (let index = 0; index < cleanOptions.length; index++) {
          if (cleanOptions[index].length === 0) {
            invalidOptionIndex = index;
            break;
          }

          for (let previousIndex = 0; previousIndex < index; previousIndex++) {
            if (
              cleanOptions[index].toLowerCase() ===
              cleanOptions[previousIndex].toLowerCase()
            ) {
              invalidOptionIndex = index;
              break;
            }
          }

          if (invalidOptionIndex !== -1) {
            break;
          }
        }

        showError(
          getOptionInput(invalidOptionIndex),
          errorElement,
          errorMessage,
        );
        return;
      }

      if (errorMessage === "Выберите номер правильного ответа.") {
        errorElement.textContent = errorMessage;
        const firstRadio =
          optionsContainer.querySelector<HTMLInputElement>('input[type="radio"]');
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
        subjectId,
        text: cleanText,
        options: cleanOptions,
        correctIndex,
      });
    } else {
      existingQuestion.text = cleanText;
      existingQuestion.options = cleanOptions;
      existingQuestion.correctIndex = correctIndex;
    }

    saveDatabase();
    modal.close();

    if (existingQuestion === null) {
      showToast("Вопрос добавлен.");
    } else {
      showToast("Вопрос обновлён.");
    }

    renderPage();
  }

  textInput.addEventListener("input", () => {
    characterCount.textContent = textInput.value.length + " / 500";
  });
  cancelButton.addEventListener("click", modal.close);
  saveButton.addEventListener("click", saveQuestion);

  buttons.append(cancelButton, saveButton);
  modal.content.append(
    textLabel,
    textInput,
    characterCount,
    optionsLabel,
    optionsContainer,
    optionButtonContainer,
    errorElement,
    buttons,
  );

  drawOptions();
  textInput.focus();
}

function deleteQuestion(question: Question): void {
  showDeleteConfirmation(
    "Удалить вопрос",
    "Вы уверены, что хотите удалить этот вопрос?",
    () => {
      const remainingQuestions: Question[] = [];
      for (const savedQuestion of database.questions) {
        if (savedQuestion.id !== question.id) {
          remainingQuestions.push(savedQuestion);
        }
      }

      database.questions = remainingQuestions;
      saveDatabase();
      renderPage();
    },
  );
}

function createQuestionCard(
  question: Question,
  questionNumber: number,
): HTMLElement {
  const card = createElement("div", "q");
  const headingRow = createElement("div", "row between");
  headingRow.style.alignItems = "flex-start";

  const questionText = createElement(
    "div",
    "q-text",
    questionNumber + ". " + question.text,
  );
  const actions = createElement("div", "row");
  const editButton = createButton("Изменить", "btn sm");
  const deleteButton = createButton("Удалить", "btn sm danger");

  editButton.addEventListener("click", () => {
    createQuestion(question.subjectId, question);
  });
  deleteButton.addEventListener("click", () => {
    deleteQuestion(question);
  });

  actions.append(editButton, deleteButton);
  headingRow.append(questionText, actions);
  card.append(headingRow);

  for (let index = 0; index < question.options.length; index++) {
    let mark = "○ ";
    let className = "opt";

    if (index === question.correctIndex) {
      mark = "✓ ";
      className += " correct";
    }

    card.append(
      createElement("div", className, mark + question.options[index]),
    );
  }

  return card;
}

function renderManagePage(): void {
  if (getSubjectById(activeSubjectId) === null) {
    activeSubjectId = null;
  }

  if (activeSubjectId === null && database.subjects.length > 0) {
    activeSubjectId = database.subjects[0].id;
  }

  const selectedSubject = getSubjectById(activeSubjectId);
  const title = createElement("h1", "", "Управление тестами");
  const description = createElement(
    "p",
    "sub",
    "Добавляйте предметы и вопросы для тестов.",
  );
  const grid = createElement("div", "grid");
  const subjectsCard = createElement("div", "card");
  const questionsCard = createElement("div", "card");
  const subjectList = createElement("div");
  subjectsCard.append(createElement("h3", "", "Предметы"));

  for (const subject of database.subjects) {
    const questionCount = getQuestionsForSubject(subject.id).length;
    const subjectRow = createElement("div", "subject");
    const subjectLabel = createElement(
      "span",
      "",
      subject.name + " · " + questionCount,
    );
    const actions = createElement("span", "acts");
    const renameButton = createButton("⚙️", "icon");
    const deleteButton = createButton("🗑️", "icon");

    renameButton.title = "Переименовать предмет";
    deleteButton.title = "Удалить предмет";

    if (subject.id === activeSubjectId) {
      subjectRow.classList.add("active");
    }

    subjectRow.addEventListener("click", () => {
      activeSubjectId = subject.id;
      questionSearchText = "";
      renderPage();
    });

    renameButton.addEventListener("click", (event) => {
      event.stopPropagation();
      renameSubject(subject);
    });

    deleteButton.addEventListener("click", (event) => {
      event.stopPropagation();
      deleteSubject(subject);
    });

    actions.append(renameButton, deleteButton);
    subjectRow.append(subjectLabel, actions);
    subjectList.append(subjectRow);
  }

  if (database.subjects.length === 0) {
    subjectList.append(createElement("div", "empty", "Пока нет предметов."));
  }

  const newSubjectRow = createElement("div", "row");
  newSubjectRow.style.marginTop = "14px";

  const newSubjectInput = document.createElement("input");
  newSubjectInput.type = "text";
  newSubjectInput.placeholder = "Название предмета";
  newSubjectInput.maxLength = 60;

  const addSubjectButton = createButton("+", "btn primary");
  const subjectError = createElement("div", "err");
  newSubjectRow.append(newSubjectInput, addSubjectButton);
  subjectsCard.append(subjectList, newSubjectRow, subjectError);

  addSubjectButton.addEventListener("click", () => {
    const subjectName = normalizeText(newSubjectInput.value);
    const errorMessage = validateSubjectName(subjectName);

    if (errorMessage !== "") {
      showError(newSubjectInput, subjectError, errorMessage);
      return;
    }

    createSubject(subjectName);
  });

  newSubjectInput.addEventListener("keydown", (event: KeyboardEvent) => {
    if (event.key === "Enter") {
      addSubjectButton.click();
    }
  });

  if (selectedSubject === null) {
    questionsCard.append(
      createElement("div", "empty", "Сначала создайте предмет."),
    );
  } else {
    renderQuestionsForSubject(selectedSubject, questionsCard);
  }

  grid.append(subjectsCard, questionsCard);
  mainElement.replaceChildren(title, description, grid);
}

function renderQuestionsForSubject(
  subject: Subject,
  questionsCard: HTMLElement,
): void {
  const allQuestions = getQuestionsForSubject(subject.id);
  const headingRow = createElement("div", "row between wrap");
  headingRow.style.marginBottom = "10px";

  const heading = createElement("h3", "", subject.name);
  heading.style.margin = "0";
  const addQuestionButton = createButton("+ Вопрос", "btn primary");

  addQuestionButton.addEventListener("click", () => {
    createQuestion(subject.id, null);
  });

  headingRow.append(heading, addQuestionButton);

  let shuffleText = "Перемешивание выключено";
  if (subject.shuffle) {
    shuffleText = "Перемешивание включено";
  }

  const subjectInfo = createElement("div", "row wrap");
  subjectInfo.style.marginBottom = "14px";
  const questionCount = createElement(
    "span",
    "pill",
    allQuestions.length + " вопросов",
  );
  const shuffleStatus = createElement("span", "pill", shuffleText);
  const duration = formatTime(getTestTimeInSeconds(allQuestions.length));
  const timeStatus = createElement("span", "pill", "Время теста: " + duration);
  subjectInfo.append(questionCount, shuffleStatus, timeStatus);
  questionsCard.append(headingRow, subjectInfo);

  const questionList = createElement("div");
  questionList.id = "q-list";

  function showQuestions(searchText: string): void {
    questionList.replaceChildren();
    const cleanSearchText = searchText.toLowerCase();
    let visibleQuestionCount = 0;

    for (let index = 0; index < allQuestions.length; index++) {
      const question = allQuestions[index];
      const questionText = question.text.toLowerCase();

      if (questionText.indexOf(cleanSearchText) === -1) {
        continue;
      }

      questionList.append(createQuestionCard(question, index + 1));
      visibleQuestionCount++;
    }

    if (visibleQuestionCount === 0) {
      let emptyText = "Вопросов пока нет.";
      if (allQuestions.length > 0) {
        emptyText = "Поиск не нашёл вопросов.";
      }

      questionList.append(createElement("div", "empty", emptyText));
    }
  }

  questionsCard.append(questionList);
  showQuestions(questionSearchText);
}

function getAvailableSubjects(): Subject[] {
  const availableSubjects: Subject[] = [];

  for (const subject of database.subjects) {
    if (getQuestionsForSubject(subject.id).length > 0) {
      availableSubjects.push(subject);
    }
  }

  return availableSubjects;
}

function updateTestSubjectInfo(
  subjectSelect: HTMLSelectElement,
  infoElement: HTMLElement,
): void {
  const subject = getSubjectById(subjectSelect.value);
  if (subject === null) {
    infoElement.textContent = "";
    return;
  }

  const questionCount = getQuestionsForSubject(subject.id).length;
  const testTime = formatTime(getTestTimeInSeconds(questionCount));
  infoElement.textContent =
    questionCount + " вопросов · время теста: " + testTime;
}

function renderTestStart(): void {
  const availableSubjects = getAvailableSubjects();
  const title = createElement("h1", "", "Пройти тест");
  const description = createElement(
    "p",
    "sub",
    "Введите имя и выберите предмет.",
  );
  const startCard = createElement("div", "card start");
  const nameLabel = createElement("label", "lbl", "Ваше имя");
  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.maxLength = 40;
  nameInput.placeholder = "Например, Арман";

  if (testState.stage === "start") {
    nameInput.value = testState.name;
  }

  const subjectLabel = createElement("label", "lbl", "Предмет");
  const subjectSelect = document.createElement("select");
  const infoElement = createElement("div", "hint");
  const errorElement = createElement("div", "err");
  const startButton = createButton("Начать тест", "btn primary");
  startButton.style.width = "100%";

  for (const subject of availableSubjects) {
    const option = document.createElement("option");
    option.value = subject.id;
    option.textContent = subject.name;
    subjectSelect.append(option);
  }

  if (availableSubjects.length === 0) {
    const emptyOption = document.createElement("option");
    emptyOption.textContent = "Нет предметов с вопросами";
    subjectSelect.append(emptyOption);
    subjectSelect.disabled = true;
    startButton.disabled = true;
  } else {
    let selectedSubjectId = availableSubjects[0].id;

    if (testState.stage === "start") {
      for (const subject of availableSubjects) {
        if (subject.id === testState.subjectId) {
          selectedSubjectId = subject.id;
          break;
        }
      }
    }

    subjectSelect.value = selectedSubjectId;
    updateTestSubjectInfo(subjectSelect, infoElement);
  }

  nameInput.addEventListener("input", () => {
    if (testState.stage === "start") {
      testState.name = nameInput.value;
    }
  });

  subjectSelect.addEventListener("change", () => {
    updateTestSubjectInfo(subjectSelect, infoElement);

    if (testState.stage === "start") {
      testState.subjectId = subjectSelect.value;
    }
  });

  startButton.addEventListener("click", () => {
    startTest(nameInput, subjectSelect, errorElement);
  });

  nameInput.addEventListener("keydown", (event: KeyboardEvent) => {
    if (event.key === "Enter") {
      startButton.click();
    }
  });

  startCard.append(
    nameLabel,
    nameInput,
    subjectLabel,
    subjectSelect,
    infoElement,
    errorElement,
    startButton,
  );
  mainElement.replaceChildren(title, description, startCard);
}

function prepareQuestionsForTest(
  questions: Question[],
  shuffleAnswers: boolean,
): Question[] {
  const testQuestions: Question[] = [];

  for (const question of questions) {
    const questionCopy: Question = {
      id: question.id,
      subjectId: question.subjectId,
      text: question.text,
      options: [],
      correctIndex: question.correctIndex,
    };

    for (const option of question.options) {
      questionCopy.options.push(option);
    }

    if (shuffleAnswers) {
      const optionIndexes: number[] = [];
      for (let index = 0; index < question.options.length; index++) {
        optionIndexes.push(index);
      }

      const shuffledIndexes = shuffleItems(optionIndexes);
      const shuffledOptions: string[] = [];
      let newCorrectIndex = 0;

      for (let index = 0; index < shuffledIndexes.length; index++) {
        const oldIndex = shuffledIndexes[index];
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

function startTest(
  nameInput: HTMLInputElement,
  subjectSelect: HTMLSelectElement,
  errorElement: HTMLElement,
): void {
  const studentName = normalizeText(nameInput.value);
  const nameError = validateStudentName(studentName);

  if (nameError !== "") {
    showError(nameInput, errorElement, nameError);
    return;
  }

  const subject = getSubjectById(subjectSelect.value);
  if (subject === null) {
    showError(subjectSelect, errorElement, "Выберите предмет.");
    return;
  }

  const subjectQuestions = getQuestionsForSubject(subject.id);
  if (subjectQuestions.length === 0) {
    showError(subjectSelect, errorElement, "В этом предмете нет вопросов.");
    return;
  }

  const testQuestions = prepareQuestionsForTest(
    subjectQuestions,
    subject.shuffle,
  );
  const answers: (number | null)[] = [];

  for (let index = 0; index < testQuestions.length; index++) {
    answers.push(null);
  }

  const startTime = getCurrentTime();
  const testLengthInMilliseconds =
    getTestTimeInSeconds(testQuestions.length) * 1000;

  testState = {
    stage: "run",
    name: studentName,
    subjectId: subject.id,
    questions: testQuestions,
    answers,
    questionIndex: 0,
    startedAt: startTime,
    deadline: startTime + testLengthInMilliseconds,
  };

  startTimer();
  currentPage = "test";
  renderPage();
}

function startTimer(): void {
  stopTimer();
  timerId = window.setInterval(updateTimer, 1000);
}

function stopTimer(): void {
  if (timerId !== null) {
    window.clearInterval(timerId);
    timerId = null;
  }
}

function updateTimer(): void {
  if (testState.stage !== "run") {
    stopTimer();
    return;
  }

  const secondsLeft = getSecondsLeft(testState.deadline);
  const timerElement = document.querySelector<HTMLElement>("#timer");

  if (timerElement !== null) {
    timerElement.textContent = "⏱ " + formatTime(secondsLeft);
    timerElement.classList.toggle("low", secondsLeft <= 30);
  }

  if (secondsLeft === 0) {
    finishTest(true);
  }
}

function renderTestPage(): void {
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

function countAnsweredQuestions(answers: (number | null)[]): number {
  let answeredCount = 0;

  for (const answer of answers) {
    if (answer !== null) {
      answeredCount++;
    }
  }

  return answeredCount;
}

function renderRunningTest(): void {
  if (testState.stage !== "run") {
    return;
  }

  const currentTest = testState;
  const questions = currentTest.questions;
  const answers = currentTest.answers;
  const questionIndex = currentTest.questionIndex;
  const currentQuestion = questions[questionIndex];
  const answeredCount = countAnsweredQuestions(answers);
  const progressPercent = (answeredCount / questions.length) * 100;
  const secondsLeft = getSecondsLeft(currentTest.deadline);

  const testPage = createElement("div", "test-wrap");
  const headerRow = createElement("div", "row between wrap");
  const studentLabel =
    currentTest.name + " · " + getSubjectName(currentTest.subjectId);
  const studentInfo = createElement("span", "sub", studentLabel);
  studentInfo.style.margin = "0";

  const timerAndCount = createElement("div", "row");
  const timer = createElement("span", "timer", "⏱ " + formatTime(secondsLeft));
  timer.id = "timer";
  timer.title = "Оставшееся время на весь тест";

  const questionCount = createElement(
    "b",
    "",
    questionIndex + 1 + " / " + questions.length,
  );
  timerAndCount.append(timer, questionCount);
  headerRow.append(studentInfo, timerAndCount);

  const progress = createElement("div", "progress");
  const progressBar = document.createElement("span");
  progressBar.style.width = progressPercent + "%";
  progress.append(progressBar);

  const questionCard = createElement("div", "card");
  questionCard.append(createElement("p", "big", currentQuestion.text));

  for (
    let optionIndex = 0;
    optionIndex < currentQuestion.options.length;
    optionIndex++
  ) {
    const optionLabel = createElement("label", "choice");
    const answerInput = document.createElement("input");
    answerInput.type = "radio";
    answerInput.name = "answer";
    answerInput.value = String(optionIndex);
    answerInput.checked = answers[questionIndex] === optionIndex;

    if (answerInput.checked) {
      optionLabel.classList.add("sel");
    }

    answerInput.addEventListener("change", () => {
      if (testState.stage === "run") {
        testState.answers[questionIndex] = optionIndex;
        renderTestPage();
      }
    });

    optionLabel.append(
      answerInput,
      document.createTextNode(" " + currentQuestion.options[optionIndex]),
    );
    questionCard.append(optionLabel);
  }

  const navigationRow = createElement("div", "row between");
  navigationRow.style.marginTop = "16px";

  const previousButton = createButton("← Назад");
  previousButton.disabled = questionIndex === 0;
  previousButton.addEventListener("click", () => {
    if (testState.stage === "run" && testState.questionIndex > 0) {
      testState.questionIndex--;
      renderTestPage();
    }
  });

  const finishButton = createButton("Завершить", "btn primary");
  finishButton.addEventListener("click", () => {
    let unansweredCount = 0;
    for (const answer of answers) {
      if (answer === null) {
        unansweredCount++;
      }
    }

    if (
      unansweredCount > 0 &&
      !window.confirm(
        "Остались вопросы без ответа: " + unansweredCount + ". Завершить тест?",
      )
    ) {
      return;
    }

    finishTest(false);
  });

  const questionButtons = createElement("div", "row");
  const nextButton = createButton("Далее →", "btn primary");
  nextButton.disabled = questionIndex === questions.length - 1;
  nextButton.addEventListener("click", () => {
    if (
      testState.stage === "run" &&
      testState.questionIndex < testState.questions.length - 1
    ) {
      testState.questionIndex++;
      renderTestPage();
    }
  });

  questionButtons.append(finishButton, nextButton);
  navigationRow.append(previousButton, questionButtons);

  const questionDots = createElement("div", "dots");
  for (let index = 0; index < questions.length; index++) {
    const dot = createButton(String(index + 1), "dot");

    if (answers[index] !== null) {
      dot.classList.add("done");
    }

    if (index === questionIndex) {
      dot.classList.add("cur");
    }

    dot.addEventListener("click", () => {
      if (testState.stage === "run") {
        testState.questionIndex = index;
        renderTestPage();
      }
    });

    questionDots.append(dot);
  }

  const abortRow = createElement("div", "row end");
  abortRow.style.marginTop = "12px";
  const abortButton = createButton("Прервать тест", "btn sm danger");
  abortButton.addEventListener("click", abortTest);
  abortRow.append(abortButton);

  questionCard.append(navigationRow, questionDots);
  testPage.append(headerRow, progress, questionCard, abortRow);
  mainElement.replaceChildren(testPage);
}

function abortTest(): void {
  if (!window.confirm("Прервать тест? Результат не будет сохранён.")) {
    return;
  }

  stopTimer();
  resetTest();
  renderPage();
}

function finishTest(timedOut: boolean): void {
  if (testState.stage !== "run") {
    return;
  }

  const currentTest = testState;
  let score = 0;

  for (let index = 0; index < currentTest.questions.length; index++) {
    const question = currentTest.questions[index];
    if (currentTest.answers[index] === question.correctIndex) {
      score++;
    }
  }

  let duration = Math.round((getCurrentTime() - currentTest.startedAt) / 1000);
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
    score,
    duration,
    timedOut,
  };

  renderPage();
}

function renderTestResult(): void {
  if (testState.stage !== "result") {
    return;
  }

  const result = testState;
  const totalQuestions = result.questions.length;
  const percent = Math.round((result.score / totalQuestions) * 100);
  let resultText = "Тест не сдан.";
  let resultColor = "#d63c3c";

  if (percent >= PASS_PERCENT) {
    resultText = "Тест сдан!";
    resultColor = "#1a9b5b";
  }

  const resultPage = createElement("div", "test-wrap");
  const resultCard = createElement("div", "card");
  resultCard.style.textAlign = "center";
  resultCard.style.marginBottom = "20px";

  const studentLabel = result.name + " · " + getSubjectName(result.subjectId);
  const studentInfo = createElement("div", "sub", studentLabel);
  studentInfo.style.margin = "0";

  const scoreElement = createElement("div", "score", percent + "%");
  scoreElement.style.color = resultColor;

  const scoreText = createElement(
    "div",
    "",
    "Правильных ответов: " +
      result.score +
      " из " +
      totalQuestions +
      ". " +
      resultText,
  );

  let timeText = "Время: " + formatTime(result.duration);
  if (result.timedOut) {
    timeText += " (время вышло)";
  }

  const timeElement = createElement("div", "hint", timeText);
  const homeButton = createButton("К списку тестов", "btn primary");
  homeButton.addEventListener("click", () => {
    resetTest();
    currentPage = "test";
    renderPage();
  });

  resultCard.append(
    studentInfo,
    scoreElement,
    scoreText,
    timeElement,
    homeButton,
  );
  resultPage.append(resultCard, createElement("h3", "", "Разбор ответов"));

  const reviewList = createElement("div");
  for (let index = 0; index < result.questions.length; index++) {
    const question = result.questions[index];
    const isCorrect = result.answers[index] === question.correctIndex;
    let reviewClass = "review bad";
    let mark = "✗";

    if (isCorrect) {
      reviewClass = "review ok";
      mark = "✓";
    }

    const reviewItem = createElement("div", reviewClass);
    const questionTitle = createElement(
      "b",
      "t",
      mark + " " + (index + 1) + ". " + question.text,
    );
    const studentAnswer = result.answers[index];
    let studentAnswerText = "нет ответа";

    if (studentAnswer !== null) {
      studentAnswerText = question.options[studentAnswer];
    }

    const studentAnswerLine = createElement(
      "div",
      "",
      "Ваш ответ: " + studentAnswerText,
    );
    reviewItem.append(questionTitle, studentAnswerLine);

    if (!isCorrect) {
      const correctAnswerLine = createElement(
        "div",
        "",
        "Правильный ответ: " + question.options[question.correctIndex],
      );
      reviewItem.append(correctAnswerLine);
    }

    reviewList.append(reviewItem);
  }

  resultPage.append(reviewList);
  mainElement.replaceChildren(resultPage);
}

function resetTest(): void {
  const name = testState.name;
  const subjectId = testState.subjectId;
  testState = {
    stage: "start",
    name,
    subjectId,
  };
}

function openPage(nextPage: PageName): void {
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

function initializeApp(): void {
  database = loadDatabase();

  if (database.subjects.length > 0) {
    activeSubjectId = database.subjects[0].id;
  }

  saveDatabase();

  const navigationButtons =
    document.querySelectorAll<HTMLButtonElement>(".nav-btn");

  for (const button of navigationButtons) {
    button.addEventListener("click", () => {
      const pageName = button.dataset.page;
      if (pageName === "crud" || pageName === "test") {
        openPage(pageName);
      }
    });
  }

  renderPage();
}

initializeApp();
