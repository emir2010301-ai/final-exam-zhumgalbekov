/* Business rules only: no page or DOM code. */
(function (root) {
  "use strict";

  function dueDateForBook(book, startDate) {
    const days = book.popular && Number(book.copies_available) <= 2 ? 7 : 14;
    const due = new Date(startDate || Date.now());
    due.setDate(due.getDate() + days);
    return due.toISOString().slice(0, 10);
  }

  function canBorrow(book, memberLoans) {
    return Number(book.copies_available) > 0 && memberLoans < 3;
  }

  function isOverdue(dueDate, today) {
    const current = today || new Date().toISOString().slice(0, 10);
    return dueDate < current;
  }

  function initials(name) {
    return String(name || "?").trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase();
  }

  function filterBooks(books, query, category) {
    const needle = String(query || "").trim().toLocaleLowerCase();
    return books.filter(book => {
      const matchesText = !needle || `${book.title} ${book.author}`.toLocaleLowerCase().includes(needle);
      const matchesCategory = !category || category === "all" || book.category === category;
      return matchesText && matchesCategory;
    });
  }

  const api = { dueDateForBook, canBorrow, isOverdue, initials, filterBooks };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.LibraryRules = api;
})(typeof window !== "undefined" ? window : globalThis);
