(() => {
  "use strict";
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const config = window.LIBRARY_CONFIG || { url: "", anonKey: "" };
  const hasSupabase = Boolean(config.url && config.anonKey && window.supabase);
  const db = hasSupabase ? window.supabase.createClient(config.url, config.anonKey) : null;

  const sampleBooks = [
    {id:"demo-1",title:"Джамиля",author:"Чингиз Айтматов",category:"Проза",year:1958,copies_total:4,copies_available:2,popular:true},
    {id:"demo-2",title:"Манас",author:"Народный эпос",category:"Эпос",year:0,copies_total:3,copies_available:3,popular:false},
    {id:"demo-3",title:"Первый учитель",author:"Чингиз Айтматов",category:"Проза",year:1962,copies_total:3,copies_available:1,popular:false},
    {id:"demo-4",title:"Ак Мөөр",author:"Молдо Кылыч",category:"Поэзия",year:1911,copies_total:2,copies_available:2,popular:true},
    {id:"demo-5",title:"Тополёк мой в красной косынке",author:"Чингиз Айтматов",category:"Проза",year:1961,copies_total:4,copies_available:4,popular:false},
    {id:"demo-6",title:"Кровавые годы",author:"Түгөлбай Сыдыкбеков",category:"История",year:1935,copies_total:2,copies_available:1,popular:false},
    {id:"demo-7",title:"Сказания о Курманжан датке",author:"Народное предание",category:"История",year:0,copies_total:2,copies_available:2,popular:false},
    {id:"demo-8",title:"Материнское поле",author:"Чингиз Айтматов",category:"Проза",year:1963,copies_total:3,copies_available:2,popular:true}
  ];
  let books = [], members = [], loans = [], activeCategory = "all", toastTimer;
  const localKey = "kitepkana-library-v1";
  const today = () => new Date().toISOString().slice(0,10);
  const datePlus = n => { const d=new Date(); d.setDate(d.getDate()+n); return d.toISOString().slice(0,10); };
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[ch]));
  const notify = message => { const toast=$("#toast"); toast.textContent=message; toast.classList.add("show"); clearTimeout(toastTimer); toastTimer=setTimeout(()=>toast.classList.remove("show"),2600); };
  const localMode = () => { try { return JSON.parse(localStorage.getItem(localKey)) || {}; } catch { return {}; } };
  const saveLocal = () => localStorage.setItem(localKey, JSON.stringify({books,members,loans}));
  const isDemoId = id => String(id).startsWith("demo-");

  async function loadData() {
    $("#catalog-state").textContent = hasSupabase ? "Подключаемся к базе данных..." : "ДЕМО-РЕЖИМ · подключите Supabase, чтобы хранить данные в облаке";
    try {
      if (db) {
        const [b,m,l] = await Promise.all([
          db.from("books").select("*").order("title"),
          db.from("members").select("*").order("name"),
          db.from("loans").select("*, books(id,title,author,popular,copies_available), members(id,name)").is("returned_at",null).order("due_date")
        ]);
        const issue = [b.error,m.error,l.error].find(Boolean); if (issue) throw issue;
        books=b.data||[]; members=m.data||[]; loans=l.data||[];
      } else {
        const saved=localMode(); books=saved.books||sampleBooks; members=saved.members||[{id:"local-m1",name:"Айдана Токтосунова"},{id:"local-m2",name:"Бекжан Осмонов"},{id:"local-m3",name:"Нуриза Абдраева"}]; loans=saved.loans||[];
      }
      render(); $("#last-updated").textContent=`${new Date().toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"})} · ${db?"SUPABASE":"ЛОКАЛЬНЫЙ РЕЖИМ"}`;
    } catch(error) {
      console.error(error); $("#catalog-state").className="notice error"; $("#catalog-state").textContent="Supabase: "+(error?.message||"неизвестная ошибка")+". Проверь URL, ключ, таблицы и RLS.";
    }
  }
  function render() {
    const shown=LibraryRules.filterBooks(books,$("#search").value,activeCategory);
    $("#stat-books").textContent=String(books.length).padStart(2,"0"); $("#stat-loans").textContent=String(loans.length).padStart(2,"0"); $("#stat-readers").textContent=String(members.length).padStart(2,"0"); $("#nav-loan-count").textContent=loans.length; $("#loan-heading-count").textContent=`${loans.length} АКТИВНЫХ`; $("#result-count").textContent=`${shown.length} ЗАПИСЕЙ`;
    $("#catalog-state").hidden=shown.length>0;
    $("#catalog-state").textContent=books.length?"Ничего не найдено. Попробуйте другой запрос или фильтр.":"Каталог пуст. Добавьте первую книгу.";
    $("#book-grid").innerHTML=shown.map(bookCard).join(""); $("#loan-list").innerHTML=loans.length?loans.map(loanRow).join(""):'<div class="empty-row">ПОКА НЕТ АКТИВНЫХ ВЫДАЧ</div>';
    $("#reader-list").innerHTML=members.length?members.map(memberCard).join(""):'<div class="empty-row">ЧИТАТЕЛИ ПОКА НЕ ДОБАВЛЕНЫ</div>';
  }
  function bookCard(book) { const available=Number(book.copies_available)||0; return `<article class="book-card"><div class="book-cover"><span class="cover-code">KRG / ${escapeHtml(book.category||"КНИГА").toUpperCase()}</span><div class="cover-lines"></div><span class="cover-mark">${escapeHtml((book.title||"К").slice(0,1))}</span>${book.popular?'<span class="popular-tag">ПОПУЛЯРНОЕ</span>':''}</div><div class="book-copy"><div class="book-category">${escapeHtml((book.category||"КНИГА").toUpperCase())}</div><h3 class="book-title">${escapeHtml(book.title)}</h3><div class="book-author">${escapeHtml(book.author)}</div><div class="book-meta"><span>${book.year?escapeHtml(book.year):"БЕЗ ДАТЫ"}</span><span class="availability ${available<=2?"low":""}">${available} / ${Number(book.copies_total)||available} ДОСТУПНО</span></div><div class="book-actions"><button data-borrow="${escapeHtml(book.id)}" ${available<1||!members.length?"disabled":""}>ВЫДАТЬ ↗</button><button class="delete-book" title="Удалить книгу" aria-label="Удалить книгу ${escapeHtml(book.title)}" data-delete-book="${escapeHtml(book.id)}">×</button></div></div></article>`; }
  function loanRow(loan) { const book=loan.books||books.find(b=>b.id===loan.book_id)||{}, member=loan.members||members.find(m=>m.id===loan.member_id)||{}; const due=loan.due_date||""; const late=LibraryRules.isOverdue(due,today()); return `<div class="loan-row"><div><span class="loan-title">${escapeHtml(book.title||"Книга")}</span><span class="loan-sub">${escapeHtml(book.author||"")}</span></div><div class="due">${escapeHtml(member.name||"Читатель")}<span class="loan-sub">ЧИТАТЕЛЬ</span></div><div class="due ${late?"overdue":""}">${late?"ПРОСРОЧЕНО · ":"ДО "}${escapeHtml(due)}<span class="loan-sub">${late?"ВЕРНИТЕ КНИГУ":"СРОК ВОЗВРАТА"}</span></div><button class="return-button" data-return="${escapeHtml(loan.id)}">ПРИНЯТЬ ↙</button></div>`; }
  function memberCard(member) { const count=loans.filter(l=>l.member_id===member.id).length; return `<article class="reader-card"><div class="reader-avatar">${escapeHtml(LibraryRules.initials(member.name))}</div><div><div class="reader-name">${escapeHtml(member.name)}</div><div class="reader-meta">${count} АКТИВН. ВЫДАЧ · ЧИТАТЕЛЬ</div></div></article>`; }
  async function addBook(values) { const row={title:values.title.trim(),author:values.author.trim(),category:values.category,year:Number(values.year)||null,copies_total:Number(values.copies),copies_available:Number(values.copies),popular:values.popular}; if(db){const {error}=await db.from("books").insert(row);if(error)throw error;}else{row.id=`local-${crypto.randomUUID()}`;books.push(row);saveLocal();} notify("Книга добавлена в каталог.");await loadData(); }
  async function addMember(values) { const row={name:values.name.trim(),contact:values.contact.trim()||null}; if(db){const {error}=await db.from("members").insert(row);if(error)throw error;}else{row.id=`local-${crypto.randomUUID()}`;members.push(row);saveLocal();} notify("Читатель добавлен.");await loadData(); }
  async function borrowBook(bookId, memberId) { const book=books.find(b=>b.id===bookId); const active=loans.filter(l=>l.member_id===memberId).length; if(!LibraryRules.canBorrow(book,active))throw new Error(active>=3?"У читателя уже 3 активные выдачи.":"Нет свободных экземпляров."); const due=LibraryRules.dueDateForBook(book,today()); if(db){const {error}=await db.from("loans").insert({book_id:bookId,member_id:memberId,borrowed_at:today(),due_date:due});if(error)throw error;}else{book.copies_available--;loans.push({id:`local-${crypto.randomUUID()}`,book_id:bookId,member_id:memberId,borrowed_at:today(),due_date:due});saveLocal();} notify(`Книга выдана до ${due}.`);await loadData(); }
  async function returnBook(loanId) { const loan=loans.find(l=>l.id===loanId); if(db){const {error}=await db.from("loans").update({returned_at:today()}).eq("id",loanId);if(error)throw error;}else{loans=loans.filter(l=>l.id!==loanId);const book=books.find(b=>b.id===loan?.book_id);if(book)book.copies_available++;saveLocal();}notify("Возврат принят. Спасибо!");await loadData(); }
  async function deleteBook(bookId) { if(!confirm("Удалить эту книгу из каталога?"))return; if(db){const {error}=await db.from("books").delete().eq("id",bookId);if(error)throw error;}else{books=books.filter(b=>b.id!==bookId);saveLocal();}notify("Книга удалена.");await loadData(); }
  function openLoan(bookId) { const book=books.find(b=>b.id===bookId); const select=$("#loan-form select[name=member_id]"); select.innerHTML=members.map(m=>`<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)}</option>`).join(""); $("#loan-book-title").textContent=`${book.title} — срок возврата ${LibraryRules.dueDateForBook(book,today())}`; $("#loan-form [name=book_id]").value=bookId; $("#loan-dialog").showModal(); }
  function bind() {
    $("#search").addEventListener("input",render); $$(".filter").forEach(button=>button.addEventListener("click",()=>{$$(".filter").forEach(b=>b.classList.remove("active"));button.classList.add("active");activeCategory=button.dataset.category;render();}));
    $("#add-book-open").addEventListener("click",()=>$("#book-dialog").showModal()); $("#add-reader-open").addEventListener("click",()=>$("#reader-dialog").showModal()); $$('[data-close]').forEach(button=>button.addEventListener("click",()=>button.closest("dialog").close()));
    $("#book-form").addEventListener("submit",async event=>{event.preventDefault();try{await addBook(Object.fromEntries(new FormData(event.currentTarget)));event.currentTarget.reset();$("#book-dialog").close();}catch(error){notify(error.message||"Не удалось добавить книгу.");}});
    $("#reader-form").addEventListener("submit",async event=>{event.preventDefault();try{await addMember(Object.fromEntries(new FormData(event.currentTarget)));event.currentTarget.reset();$("#reader-dialog").close();}catch(error){notify(error.message||"Не удалось добавить читателя.");}});
    $("#loan-form").addEventListener("submit",async event=>{event.preventDefault();const data=new FormData(event.currentTarget);try{await borrowBook(data.get("book_id"),data.get("member_id"));$("#loan-dialog").close();}catch(error){notify(error.message||"Не удалось оформить выдачу.");}});
    $("#book-grid").addEventListener("click",event=>{const borrow=event.target.closest("[data-borrow]");const del=event.target.closest("[data-delete-book]");if(borrow)openLoan(borrow.dataset.borrow);if(del)deleteBook(del.dataset.deleteBook).catch(e=>notify(e.message||"Ошибка удаления."));});
    $("#loan-list").addEventListener("click",event=>{const button=event.target.closest("[data-return]");if(button)returnBook(button.dataset.return).catch(e=>notify(e.message||"Ошибка возврата."));});
  }
  document.addEventListener("DOMContentLoaded",()=>{bind();loadData();});
})();
