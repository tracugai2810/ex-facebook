/**
 * Lục Hào FB Auto v1.4.1
 * --------------------------------------------------
 * - Bài có seri:   [Seri: xxx] [datetime picker] [Ảnh] [Chữ]
 * - Bài không có:  [input Enter] -> như trên + [×]
 * - Fix: không dùng capture=true (gây block click nút con)
 * - Chặn event nổi bọt chỉ khi click ra ngoài các phần tử tương tác
 * --------------------------------------------------
 */
(() => {
  "use strict";

  const LH_FB = {
    CONFIG: {
      APP_URL: "https://luc-hao-public.vercel.app/",
      KEYWORD_REGEX: /(?:seri|số\s*seri|so\s*seri|mã|ms|tiền)[\s:]*(\d{6,12})/i,
      SERIAL_LOOSE:  /(?:seri|số|so|mã|ms)(\d{6,12})/i,
      SERIAL_REGEX:  /\b\d{6,12}\b/g,
    },

    STATE: { toastTimer: null },

    utils: {
      log: (...m) => console.log("[LH-FB]", ...m),

      toast(msg, cls) {
        let t = document.getElementById("sa-toast");
        if (!t) {
          t = document.createElement("div");
          t.id = "sa-toast";
          document.body.appendChild(t);
        }
        t.textContent = msg;
        t.className = cls || "info";
        t.style.display = "flex";
        clearTimeout(LH_FB.STATE.toastTimer);
        LH_FB.STATE.toastTimer = setTimeout(() => { t.style.display = "none"; }, 3500);
      },

      dataURLtoBlob(dataurl) {
        const arr  = dataurl.split(',');
        const mime = arr[0].match(/:(.*?);/)[1];
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8 = new Uint8Array(n);
        while (n--) u8[n] = bstr.charCodeAt(n);
        return new Blob([u8], { type: mime });
      },

      // Chặn event nổi bọt LÊN TRÊN — KHÔNG dùng capture
      // Chỉ gọi trên event handler của từng element, không đặt ở bar cha
      sp(e) {
        e.stopPropagation();
      },

      extractSerial(text) {
        const kw = text.match(LH_FB.CONFIG.KEYWORD_REGEX);
        if (kw) return kw[1];
        const loose = text.match(LH_FB.CONFIG.SERIAL_LOOSE);
        if (loose) return loose[1];
        const gen = text.match(LH_FB.CONFIG.SERIAL_REGEX);
        return gen ? gen[0] : null;
      },

      extractGender(text) {
        const lower = text.toLowerCase();
        if (/\b(?:nữ|gái|nu|gai|female)\b/.test(lower)) return "Nữ";
        return "Nam"; // Default
      },

      extractDatetime(textContent, articleEl) {
        const now = new Date();

        // Tìm GIỜ trong nội dung
        const hourPatterns = [
          /(\d{1,2})\s*[hH]\s*(\d{1,2})\s*(?:p|ph|'|’| phút)?\s*(am|pm|sáng|chiều|tối|đêm)?/i,
          /(\d{1,2})\s*[hH]\b\s*(am|pm|sáng|chiều|tối|đêm)?/i,
          /(\d{1,2})\s*:\s*(\d{1,2})\s*(am|pm|sáng|chiều|tối|đêm)?/i,
          /(\d{1,2})\s*giờ\s*(\d{1,2})\s*(?:p|ph|'|’| phút)?\s*(am|pm|sáng|chiều|tối|đêm)?/i,
          /(\d{1,2})\s*giờ\b\s*(am|pm|sáng|chiều|tối|đêm)?/i,
        ];
        let hour = null, minute = 0, ampm = "";
        for (const pat of hourPatterns) {
          const m = textContent.match(pat);
          if (m) {
            const h = parseInt(m[1]);
            if (h >= 0 && h <= 23) {
              hour = h;
              if (m[2]) {
                 if (isNaN(parseInt(m[2], 10))) {
                     ampm = m[2].toLowerCase();
                 } else {
                     minute = Math.min(parseInt(m[2]), 59);
                     if (m[3]) ampm = m[3].toLowerCase();
                 }
              }
              break;
            }
          }
        }

        if (hour !== null) {
           if (hour === 12) {
               if (ampm === "am" || ampm === "sáng" || (ampm === "" && (/\bam\b/.test(textContent.toLowerCase()) || textContent.toLowerCase().includes("sáng")))) {
                   hour = 0;
               }
           } else if (hour < 12) {
               if (ampm === "pm" || ampm === "chiều" || ampm === "tối" || ampm === "đêm") {
                   hour += 12;
               } else if (ampm === "") {
                   const lowerText = textContent.toLowerCase();
                   if (lowerText.includes("chiều") || lowerText.includes("tối") || lowerText.includes("đêm") || /\bpm\b/.test(lowerText)) {
                       if (!lowerText.includes("sáng") && !/\bam\b/.test(lowerText)) {
                           hour += 12;
                       }
                   }
               }
           }
        }

        // Tìm NGÀY trong nội dung
        const datePatterns = [
          { re: /(?:ngày\s*)?(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})/i, fn: m => {
              let y = +m[3];
              if (y < 100) y += 2000;
              return { d: +m[1], mo: +m[2], y: y };
          }},
          { re: /ngày\s*(\d{1,2})[\/\-\.](\d{1,2})/i, fn: m => ({ d: +m[1], mo: +m[2], y: now.getFullYear() }) },
          { re: /(\d{1,2})\/(\d{1,2})/,           fn: m => ({ d: +m[1], mo: +m[2], y: now.getFullYear() }) },
          { re: /ngày\s*(\d{1,2})\s*tháng\s*(\d{1,2})/i, fn: m => ({ d: +m[1], mo: +m[2], y: now.getFullYear() }) },
          { re: /(\d{1,2})\s*tháng\s*(\d{1,2})/i,         fn: m => ({ d: +m[1], mo: +m[2], y: now.getFullYear() }) },
          { re: /ngày\s*(\d{1,2})/i,               fn: m => ({ d: +m[1], mo: now.getMonth()+1, y: now.getFullYear() }) },
        ];
        let day = null, month = null, year = now.getFullYear();
        for (const { re, fn } of datePatterns) {
          const m = textContent.match(re);
          if (m) {
            const r = fn(m);
            if (r.d >= 1 && r.d <= 31 && r.mo >= 1 && r.mo <= 12) {
              day = r.d; month = r.mo; year = r.y; break;
            }
          }
        }

        if (hour !== null || day !== null) {
          const d = new Date(now);
          if (day   !== null) { d.setFullYear(year); d.setMonth(month-1); d.setDate(day); }
          if (hour  !== null) { d.setHours(hour); d.setMinutes(minute); d.setSeconds(0); }
          return { date: d, source: 'content' };
        }

        // Fallback: timestamp FB
        if (articleEl) {
          // Thử data-utime
          const uEl = articleEl.querySelector('[data-utime]');
          if (uEl) {
            const ut = uEl.getAttribute('data-utime');
            if (ut) return { date: new Date(+ut * 1000), source: 'post_time' };
          }
          // Thử aria-label trên link: "13 tháng 4 lúc 20:25"
          const links = articleEl.querySelectorAll('a[aria-label], abbr[aria-label]');
          for (const a of links) {
            const label = a.getAttribute('aria-label') || '';
            const m = label.match(/(\d{1,2})\s*tháng\s*(\d{1,2}).*?(\d{1,2}):(\d{2})/i);
            if (m) {
              const d = new Date(now);
              d.setMonth(+m[2]-1); d.setDate(+m[1]);
              d.setHours(+m[3]); d.setMinutes(+m[4]); d.setSeconds(0);
              return { date: d, source: 'post_time' };
            }
          }
        }

        return { date: now, source: 'now' };
      },

      toLocalInputValue(date) {
        const p = n => String(n).padStart(2, '0');
        return `${date.getFullYear()}-${p(date.getMonth()+1)}-${p(date.getDate())}T${p(date.getHours())}:${p(date.getMinutes())}`;
      },

      isPostMessage(node) {
        let el = node.parentElement;
        while (el && el !== document.body) {
          const role  = (el.getAttribute("role")       || "").toLowerCase();
          const label = (el.getAttribute("aria-label") || "").toLowerCase();
          if (role === "list" || role === "listitem" || role === "complementary" ||
              label.includes("comment") || label.includes("bình luận") ||
              label.includes("reply")   || label.includes("trả lời")) return false;
          if (role === "article") {
            let p = el.parentElement;
            while (p && p !== document.body) {
              const pr = (p.getAttribute("role")       || "").toLowerCase();
              const pl = (p.getAttribute("aria-label") || "").toLowerCase();
              if (pr === "list" || pr === "listitem" ||
                  pl.includes("comment") || pl.includes("bình luận")) return false;
              p = p.parentElement;
            }
            return true;
          }
          el = el.parentElement;
        }
        return true;
      },

      getArticle(node) {
        let el = node.parentElement;
        while (el && el !== document.body) {
          if ((el.getAttribute("role") || "").toLowerCase() === "article") return el;
          el = el.parentElement;
        }
        return null;
      },

      buildUrl(serial, date) {
        const url = new URL(LH_FB.CONFIG.APP_URL);
        url.searchParams.set("sa_serial", serial);
        if (date) {
          const p = n => String(n).padStart(2, '0');
          url.searchParams.set("sa_date",   `${date.getFullYear()}-${p(date.getMonth()+1)}-${p(date.getDate())}`);
          url.searchParams.set("sa_hour",   String(date.getHours()));
          url.searchParams.set("sa_minute", String(date.getMinutes()));
        }
        return url.toString();
      },
    },

    ui: {
      injectBar(anchorNode, serial, dtInfo, gender, position = "afterend", rawText = "") {
        const bar = document.createElement("div");
        bar.className = "sa-action-bar";
        bar._dtDate   = dtInfo.date;
        bar._dtSource = dtInfo.source;
        bar._gender   = gender || "Nam";
        bar._cung     = ""; // Mặc định là Nguyên bản
        bar._rawText  = rawText;

        // KHÔNG dùng addEventListener capture=true — sẽ block click của nút con
        // Thay vào đó: chỉ stopPropagation trên chính bar khi click vào vùng trắng
        bar.addEventListener("click", (e) => {
          // Chỉ chặn nếu click đúng vào bar (không phải nút/input con)
          if (e.target === bar) e.stopPropagation();
        });

        anchorNode.insertAdjacentElement(position, bar);

        if (serial) {
          LH_FB.ui.renderSerial(bar, serial, false);
        } else {
          LH_FB.ui.renderInputMode(bar);
        }
      },

      renderSerial(bar, serial, showClose) {
        const dtDate   = bar._dtDate   || new Date();
        const dtSource = bar._dtSource || 'now';
        bar.innerHTML  = "";
        bar._dtDate    = dtDate;
        bar._dtSource  = dtSource;

        const num = serial.replace(/\D/g, "");
        const sp  = LH_FB.utils.sp;
        const sep = () => { const s = document.createElement("span"); s.className = "sa-divider"; return s; };

        // Seri label
        const lbl = document.createElement("span");
        lbl.className   = "sa-serial-label";
        lbl.title       = "Click để copy";
        lbl.textContent = "Seri: " + num;
        lbl.addEventListener("click", (e) => {
          sp(e);
          navigator.clipboard.writeText(num).then(() => LH_FB.utils.toast("Đã copy: " + num, "success"));
        });
        bar.appendChild(lbl);
        bar.appendChild(sep());
        
        // Gender Picker
        const genderSel = document.createElement("select");
        genderSel.className = "sa-gender-select";
        genderSel.innerHTML = `<option value="Nam">Nam</option><option value="Nữ">Nữ</option>`;
        genderSel.value = bar._gender;
        genderSel.addEventListener("click", sp);
        genderSel.addEventListener("change", (e) => { sp(e); bar._gender = genderSel.value; });
        bar.appendChild(genderSel);
        bar.appendChild(sep());

        // Datetime picker
        const dtWrap = document.createElement("span");
        dtWrap.className = "sa-dt-wrap";

        const srcIcon = { content: "📌", post_time: "🕐", now: "⏱" }[dtSource] || "⏱";
        const srcTip  = { content: "Giờ từ nội dung bài", post_time: "Giờ đăng bài", now: "Giờ hiện tại" }[dtSource] || "";
        const ico = document.createElement("span");
        ico.className   = "sa-dt-icon";
        ico.textContent = srcIcon;
        ico.title       = srcTip;
        dtWrap.appendChild(ico);

        const dtInput = document.createElement("input");
        dtInput.type      = "datetime-local";
        dtInput.className = "sa-dt-input";
        dtInput.value     = LH_FB.utils.toLocalInputValue(dtDate);
        dtInput.title     = "Chọn ngày giờ lập quẻ";
        // Chặn keydown/click nổi bọt lên FB nhưng input vẫn hoạt động
        dtInput.addEventListener("click",   sp);
        dtInput.addEventListener("keydown", sp);
        dtInput.addEventListener("change",  (e) => {
          sp(e);
          if (dtInput.value) bar._dtDate = new Date(dtInput.value);
        });
        dtWrap.appendChild(dtInput);

        bar.appendChild(dtWrap);
        bar.appendChild(sep());

        // Nút Ảnh Lục Hào
        const btnImg = document.createElement("button");
        btnImg.className   = "sa-btn sa-btn-img";
        btnImg.textContent = "Ảnh";
        btnImg.addEventListener("click", (e) => {
          sp(e);
          LH_FB.actions.runImage(num, bar._dtDate, btnImg, bar);
        });
        bar.appendChild(btnImg);
        bar.appendChild(sep());
        
        // Cung Vị Picker (Phi Tinh)
        const cungSel = document.createElement("select");
        cungSel.className = "sa-cung-select";
        cungSel.innerHTML = `
          <option value="">Lá số gốc</option>
          <option value="Mệnh">Mệnh</option>
          <option value="Huynh Đệ">Huynh Đệ</option>
          <option value="Phu Thê">Phu Thê</option>
          <option value="Tử Nữ">Tử Nữ</option>
          <option value="Tài Bạch">Tài Bạch</option>
          <option value="Tật Ách">Tật Ách</option>
          <option value="Thiên Di">Thiên Di</option>
          <option value="Nô Bộc">Nô Bộc</option>
          <option value="Quan Lộc">Quan Lộc</option>
          <option value="Điền Trạch">Điền Trạch</option>
          <option value="Phúc Đức">Phúc Đức</option>
          <option value="Phụ Mẫu">Phụ Mẫu</option>
        `;
        cungSel.value = bar._cung;
        cungSel.addEventListener("click", sp);
        cungSel.addEventListener("change", (e) => { sp(e); bar._cung = cungSel.value; });
        bar.appendChild(cungSel);
        bar.appendChild(sep());
        
        // Nút Tử Vi
        const btnLs = document.createElement("button");
        btnLs.className = "sa-btn sa-btn-ls";
        btnLs.textContent = "LS";
        btnLs.title = "Lập lá số Tử Vi / Phi Tinh";
        btnLs.addEventListener("click", (e) => {
          sp(e);
          LH_FB.actions.runTuVi(bar._gender, bar._dtDate, bar._cung, btnLs, bar);
        });
        bar.appendChild(btnLs);

        if (showClose) {
          bar.appendChild(sep());
          const btnX = document.createElement("button");
          btnX.className = "sa-btn-close";
          btnX.innerHTML  = "&times;";
          btnX.title      = "Nhập lại seri";
          btnX.addEventListener("click", (e) => {
            sp(e);
            LH_FB.ui.renderInputMode(bar);
          });
          bar.appendChild(btnX);
        }
      },

      renderInputMode(bar) {
        const dtDate = bar._dtDate || new Date();
        bar.innerHTML = "";
        bar._dtDate   = dtDate;
        const sp = LH_FB.utils.sp;

        const inp = document.createElement("input");
        inp.className   = "sa-input";
        inp.placeholder = "Nhập seri, bấm Enter...";
        inp.type        = "text";
        inp.maxLength   = 12;

        inp.addEventListener("click",    sp);
        inp.addEventListener("mousedown",sp);
        inp.addEventListener("keydown",  (e) => {
          sp(e);
          if (e.key === "Enter") {
            e.preventDefault();
            const val = inp.value.trim().replace(/\D/g, "");
            if (val.length >= 6) {
              LH_FB.ui.renderSerial(bar, val, true);
              const txt = (bar._rawText || "").substring(0, 100);
              if (txt) sessionStorage.setItem("LH_MANUAL_" + txt, val);
            } else {
              LH_FB.utils.toast("Seri tối thiểu 6 chữ số", "error");
            }
          }
        });

        // Gender Picker cho Input Mode
        const genderSel = document.createElement("select");
        genderSel.className = "sa-gender-select";
        genderSel.innerHTML = `<option value="Nam">Nam</option><option value="Nữ">Nữ</option>`;
        genderSel.value = bar._gender;
        genderSel.addEventListener("click", sp);
        genderSel.addEventListener("change", (e) => { sp(e); bar._gender = genderSel.value; });
        bar.appendChild(genderSel);
        
        const sep = document.createElement("span"); sep.className = "sa-divider";
        bar.appendChild(sep);
        
        // Datetime picker
        const dtInput = document.createElement("input");
        dtInput.type      = "datetime-local";
        dtInput.className = "sa-dt-input";
        dtInput.value     = LH_FB.utils.toLocalInputValue(dtDate);
        dtInput.title     = "Chọn ngày giờ";
        dtInput.addEventListener("click",   sp);
        dtInput.addEventListener("keydown", sp);
        dtInput.addEventListener("change",  (e) => {
          sp(e);
          if (dtInput.value) bar._dtDate = new Date(dtInput.value);
        });
        bar.appendChild(dtInput);
        
        const sep2 = document.createElement("span"); sep2.className = "sa-divider";
        bar.appendChild(sep2);

        // Cung Vị Picker (Phi Tinh)
        const cungSel = document.createElement("select");
        cungSel.className = "sa-cung-select";
        cungSel.innerHTML = `
          <option value="">Lá số gốc</option>
          <option value="Mệnh">Mệnh</option>
          <option value="Huynh Đệ">Huynh Đệ</option>
          <option value="Phu Thê">Phu Thê</option>
          <option value="Tử Nữ">Tử Nữ</option>
          <option value="Tài Bạch">Tài Bạch</option>
          <option value="Tật Ách">Tật Ách</option>
          <option value="Thiên Di">Thiên Di</option>
          <option value="Nô Bộc">Nô Bộc</option>
          <option value="Quan Lộc">Quan Lộc</option>
          <option value="Điền Trạch">Điền Trạch</option>
          <option value="Phúc Đức">Phúc Đức</option>
          <option value="Phụ Mẫu">Phụ Mẫu</option>
        `;
        cungSel.value = bar._cung || "";
        cungSel.addEventListener("click", sp);
        cungSel.addEventListener("change", (e) => { sp(e); bar._cung = cungSel.value; });
        bar.appendChild(cungSel);
        
        const sep3 = document.createElement("span"); sep3.className = "sa-divider";
        bar.appendChild(sep3);

        // Nút Tử Vi luôn hiện ở Input Mode
        const btnLs = document.createElement("button");
        btnLs.className = "sa-btn sa-btn-ls";
        btnLs.textContent = "LS";
        btnLs.title = "Lập lá số Tử Vi / Phi Tinh";
        btnLs.addEventListener("click", (e) => {
          sp(e);
          LH_FB.actions.runTuVi(bar._gender, bar._dtDate, bar._cung, btnLs, bar);
        });
        bar.appendChild(btnLs);
        
        // KHÔNG auto-focus (gây scroll)
        bar.appendChild(inp);
      },
    },

    actions: {
      async runImage(serial, date, btn, bar) {
        LH_FB.utils.toast("Đang xử lý quẻ ảnh...", "info");
        const oldText = btn.textContent;
        btn.textContent = "...";
        btn.disabled    = true;

        // Luôn lấy date tại thời điểm click (có thể user đã đổi picker)
        const effectiveDate = (bar && bar._dtDate) ? bar._dtDate : date;
        const url = LH_FB.utils.buildUrl(serial, effectiveDate) + "&sa_mode=image";

        const overlay = document.createElement("div");
        overlay.className = "sa-popup-overlay sa-silent";
        const box    = document.createElement("div");
        box.className = "sa-popup-box";
        const iframe  = document.createElement("iframe");
        iframe.src       = url;
        iframe.className = "sa-popup-iframe";
        box.appendChild(iframe);
        overlay.appendChild(box);
        document.body.appendChild(overlay);

        const onMsg = async (e) => {
          if (e.data?.type === "SA_STATUS") {
            LH_FB.utils.toast(e.data.payload, "info");
            return;
          }
          if (e.data?.type === "SA_RESULT_READY") {
            window.removeEventListener("message", onMsg);
            if (btn._saTimeoutId) clearTimeout(btn._saTimeoutId);
            const data = e.data.payload;
            btn.textContent = "Copy ảnh";
            btn.disabled    = false;
            btn.style.cssText = "background:#dcfce7;color:#15803d;border-color:#86efac;";
            LH_FB.utils.toast("Có kết quả! Bấm 'Copy ảnh'.", "success");

            // Thay listener cũ bằng listener mới
            const newBtn = btn.cloneNode(true);
            btn.parentNode.replaceChild(newBtn, btn);
            newBtn.addEventListener("click", async (ev) => {
              LH_FB.utils.sp(ev);
              try {
                const blob = LH_FB.utils.dataURLtoBlob(data);
                await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
                LH_FB.utils.toast("Đã copy ảnh vào clipboard!", "success");
                overlay.remove();
                
                const finalBtn = newBtn.cloneNode(true);
                newBtn.parentNode.replaceChild(finalBtn, newBtn);
                finalBtn.textContent = "Ảnh";
                finalBtn.style.cssText = "";
                finalBtn.disabled = false;
                finalBtn.addEventListener("click", (e) => {
                  LH_FB.utils.sp(e);
                  LH_FB.actions.runImage(serial, null, finalBtn, bar);
                });
              } catch (err) {
                LH_FB.utils.toast("Lỗi copy: " + err.message, "error");
              }
            });
          }
        };

        window.addEventListener("message", onMsg);
        btn._saTimeoutId = setTimeout(() => {
          if (btn.textContent === "..." || btn.disabled) {
            window.removeEventListener("message", onMsg);
            overlay.remove();
            btn.textContent = oldText;
            btn.disabled    = false;
            LH_FB.utils.toast("Quá thời gian, thử lại.", "error");
          }
        }, 60000);
      },

      async runTuVi(gender, date, cung, btn, bar) {
        LH_FB.utils.toast("Đang lập lá số Tử Vi...", "info");
        const oldText = btn.textContent;
        btn.textContent = "...";
        btn.disabled    = true;

        const effectiveDate = (bar && bar._dtDate) ? bar._dtDate : date;
        const url = new URL("https://tu-vi-six.vercel.app/");
        url.searchParams.set("sa_mode", "image");
        url.searchParams.set("sa_gender", gender);
        if (cung) url.searchParams.set("sa_cung", cung);
        
        if (effectiveDate) {
          const p = n => String(n).padStart(2, '0');
          url.searchParams.set("sa_day", effectiveDate.getDate());
          url.searchParams.set("sa_month", effectiveDate.getMonth() + 1);
          url.searchParams.set("sa_year", effectiveDate.getFullYear());
          url.searchParams.set("sa_hour", effectiveDate.getHours());
          url.searchParams.set("sa_minute", effectiveDate.getMinutes());
        }

        const overlay = document.createElement("div");
        overlay.className = "sa-popup-overlay sa-silent";
        const box    = document.createElement("div");
        box.className = "sa-popup-box";
        const iframe  = document.createElement("iframe");
        iframe.src       = url.toString();
        iframe.className = "sa-popup-iframe";
        box.appendChild(iframe);
        overlay.appendChild(box);
        document.body.appendChild(overlay);

        const onMsg = async (e) => {
          if (e.data?.type === "SA_STATUS") {
            LH_FB.utils.toast(e.data.payload, "info");
            return;
          }
          if (e.data?.type === "SA_RESULT_READY" || e.data?.type === "SA_TEXT_READY") {
            window.removeEventListener("message", onMsg);
            if (btn._saTimeoutId) clearTimeout(btn._saTimeoutId);
            const data = e.data.payload;
            const isText = (e.data.type === "SA_TEXT_READY");
            btn.textContent = "Copy LS";
            btn.disabled    = false;
            btn.style.cssText = "background:#dcfce7;color:#15803d;border-color:#86efac;";
            LH_FB.utils.toast("Có lá số! Bấm 'Copy LS'.", "success");

            const newBtn = btn.cloneNode(true);
            btn.parentNode.replaceChild(newBtn, btn);
            newBtn.addEventListener("click", async (ev) => {
              LH_FB.utils.sp(ev);
              try {
                if (isText) {
                   await navigator.clipboard.writeText(data);
                   LH_FB.utils.toast("Đã copy text lá số!", "success");
                } else if (data.startsWith("http")) {
                   // Fallback tải URL trực tiếp hoặc copy link
                   await navigator.clipboard.writeText(data);
                   LH_FB.utils.toast("Đã copy link ảnh", "success");
                } else {
                   const blob = LH_FB.utils.dataURLtoBlob(data);
                   await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
                   LH_FB.utils.toast("Đã copy lá số vào clipboard!", "success");
                }
                overlay.remove();
                
                const finalBtn = newBtn.cloneNode(true);
                newBtn.parentNode.replaceChild(finalBtn, newBtn);
                finalBtn.textContent = oldText;
                finalBtn.style.cssText = "";
                finalBtn.disabled = false;
                
                // Gọi background script để mở tuần tự Popup AI (Gemini -> Claude)
                try {
                  chrome.runtime.sendMessage({ 
                    action: "open_ai_popup",
                    sw: window.screen.width,
                    sh: window.screen.height
                  });
                } catch (err) {
                  console.error("Lỗi gọi popup:", err);
                }

                finalBtn.addEventListener("click", (e) => {
                  LH_FB.utils.sp(e);
                  LH_FB.actions.runTuVi(gender, null, bar._cung, finalBtn, bar);
                });
              } catch (err) {
                LH_FB.utils.toast("Lỗi copy: " + err.message, "error");
              }
            });
          }
        };

        window.addEventListener("message", onMsg);
        btn._saTimeoutId = setTimeout(() => {
          if (btn.textContent === "..." || btn.disabled) {
            window.removeEventListener("message", onMsg);
            overlay.remove();
            btn.textContent = oldText;
            btn.disabled    = false;
            LH_FB.utils.toast("Lỗi tải lá số Tử Vi, thử lại.", "error");
          }
        }, 60000);
      }
    },

    scanner: {
      scan() {
        // 1. Luồng chuẩn & Luồng in đậm
        const textNodes = document.querySelectorAll(
          '[data-ad-comet-preview="message"]:not([data-lh-processed]), [data-ad-preview="message"]:not([data-lh-processed]), h3.html-h3:not([data-lh-processed])'
        );
        textNodes.forEach(msgNode => {
          if (msgNode.dataset.lhProcessed) return;
          if (!LH_FB.utils.isPostMessage(msgNode)) {
            msgNode.dataset.lhProcessed = "skip";
            return;
          }
          
          const articleEl = LH_FB.utils.getArticle(msgNode);
          
          // Tránh lấy nhầm thẻ h3 (có thể là tên tác giả) nếu bài đã có chữ chuẩn
          if (msgNode.tagName === 'H3' && articleEl) {
             const hasNormalText = articleEl.querySelector('[data-ad-comet-preview="message"], [data-ad-preview="message"]');
             if (hasNormalText) {
                msgNode.dataset.lhProcessed = "skip";
                return;
             }
          }

          msgNode.dataset.lhProcessed = "true";

          let anchor = msgNode;
          let text = "";

          if (msgNode.tagName === 'H3') {
             let textContainer = msgNode.closest('[dir="auto"]');
             
             if (textContainer && textContainer.tagName === 'SPAN') {
                 if (textContainer.parentElement && textContainer.parentElement.tagName === 'DIV' && textContainer.parentElement !== articleEl) {
                     textContainer = textContainer.parentElement;
                 }
             }

             if (textContainer) {
                 anchor = textContainer;
             } else {
                 anchor = msgNode.closest('div.html-div') || msgNode;
             }
             
             if (anchor.dataset.lhProcessed) return;
             anchor.dataset.lhProcessed = "true";
             
             text = anchor.innerText;
          } else {
             text = msgNode.innerText;
          }

          text = (text || "").trim();
          let serial = LH_FB.utils.extractSerial(text);
          if (!serial && text.length > 0) {
            const cached = sessionStorage.getItem("LH_MANUAL_" + text.substring(0, 100));
            if (cached) serial = cached;
          }

          const dtInfo = LH_FB.utils.extractDatetime(text, articleEl);
          const gender = LH_FB.utils.extractGender(text);
          LH_FB.ui.injectBar(anchor, serial, dtInfo, gender, "afterend", text);
        });

        // 2. Luồng Fallback cuối cùng: Bài không có chữ (chỉ có ảnh/video)
        const likeBtns = document.querySelectorAll(
          'div[aria-label*="Thích"]:not([data-lh-like-processed]), div[aria-label*="Like"]:not([data-lh-like-processed])'
        );
        likeBtns.forEach(btn => {
           if (btn.dataset.lhLikeProcessed) return;
           btn.dataset.lhLikeProcessed = "true";

           // Bỏ qua nút like của bình luận
           if (!LH_FB.utils.isPostMessage(btn)) return;

           const articleEl = LH_FB.utils.getArticle(btn);
           if (!articleEl) return;
           
           // Nếu bài viết này đã có thanh công cụ thì bỏ qua
           if (articleEl.querySelector('.sa-action-bar')) return;

           let btnContainer = btn;
           for (let i = 0; i < 3; i++) {
             if (btnContainer.parentElement && btnContainer.parentElement.tagName === 'DIV') {
               btnContainer = btnContainer.parentElement;
             }
           }

           const dtInfo = LH_FB.utils.extractDatetime("", articleEl);
           LH_FB.ui.injectBar(btnContainer, null, dtInfo, "Nam", "beforebegin", "");
        });
      },
    },

    init() {
      LH_FB.utils.log("v1.4.9 Perfect Time Parser Ready.");
      LH_FB.scanner.scan();
      
      // Chạy backup mỗi 5 giây phòng hờ
      setInterval(() => LH_FB.scanner.scan(), 5000);
      
      let debounce;
      new MutationObserver((mutations) => {
        let hasNewElements = false;
        for (let i = 0; i < mutations.length; i++) {
          if (mutations[i].addedNodes.length > 0) {
            for (let j = 0; j < mutations[i].addedNodes.length; j++) {
              if (mutations[i].addedNodes[j].nodeType === 1) { // 1 = ELEMENT_NODE
                hasNewElements = true;
                break;
              }
            }
          }
          if (hasNewElements) break;
        }
        if (!hasNewElements) return;

        clearTimeout(debounce);
        debounce = setTimeout(() => LH_FB.scanner.scan(), 1000);
      }).observe(document.body, { childList: true, subtree: true });
    },
  };

  LH_FB.init();
})();
