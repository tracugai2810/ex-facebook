(function() {
    "use strict";

    const log = (msg) => {
      console.log("[SA-APP]", msg);
      window.parent.postMessage({ type: "SA_STATUS", payload: msg }, "*");
    };

    const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    const urlParams = new URLSearchParams(window.location.search);
    const mode   = urlParams.get('sa_mode') || 'text';
    const isTuVi = window.location.href.includes("tu-vi-six");

    const serial = urlParams.get('sa_serial') || urlParams.get('serial');
    const saDate = urlParams.get('sa_date');
    const saHour = urlParams.get('sa_hour');
    const saMin  = urlParams.get('sa_minute');
    const saCung = urlParams.get('sa_cung');
    
    // Tu Vi params
    const saGender = urlParams.get('sa_gender');
    const saDay = urlParams.get('sa_day');
    const saMonth = urlParams.get('sa_month');
    const saYear = urlParams.get('sa_year');

    if (!isTuVi && !serial) return;

    if (!isTuVi && !serial) return;

    log(`Automator v8.4 [${isTuVi ? 'TU-VI' : 'LUC-HAO'}] - Sẵn sàng!`);

    const huntElement = (selectorOrFn, timeout = 15000) => {
      return new Promise((resolve) => {
        const start = Date.now();
        const timer = setInterval(() => {
          let el = typeof selectorOrFn === 'function' ? selectorOrFn() : document.querySelector(selectorOrFn);
          if (el) {
            const style = window.getComputedStyle(el);
            if (style.display !== 'none' && style.visibility !== 'hidden' && el.offsetParent !== null) {
               clearInterval(timer); return resolve(el);
            }
          }
          if (Date.now() - start > timeout) { clearInterval(timer); return resolve(null); }
        }, 100);
      });
    };

    const fillInput = (el, value) => {
      el.focus();
      const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
      if (nativeSetter && nativeSetter.set) { nativeSetter.set.call(el, value); }
      else { el.value = value; }
      el.dispatchEvent(new Event('input',  { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };

    const fillSelect = (el, valueText) => {
      el.focus();
      const targetOpt = Array.from(el.options).find(o => {
          const text = (o.textContent || o.innerText || "").toLowerCase();
          return text.includes(valueText.toLowerCase()) || o.value.toLowerCase() === valueText.toLowerCase();
      });
      const valToSet = targetOpt ? targetOpt.value : valueText;

      const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value');
      if (nativeSetter && nativeSetter.set) { nativeSetter.set.call(el, valToSet); }
      else { el.value = valToSet; }
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };

    const runFlow = async () => {
      try {
        const isSilent = mode === 'image';
        log("Đang nạp UI...");
        await wait(isSilent ? 200 : 600);

        if (isTuVi) {
          // ==================== TỬ VI ====================
          log("Đang điền form Tử Vi...");

          await huntElement('input[type="number"]', 10000);
          
          // Điền tên
          const nameInput = document.querySelector('input[placeholder="Đương số"]');
          if (nameInput) fillInput(nameInput, "Khách FB");

          // Chọn Giới tính
          const selects = document.querySelectorAll('select');
          if (selects.length > 0 && saGender) {
            fillSelect(selects[0], saGender);
          }

          // Chọn Lịch
          if (selects.length > 1) {
            fillSelect(selects[1], "solar"); // Lịch Dương
          }

          // Điền Giờ sinh
          const timeInput = document.querySelector('input[type="time"]');
          if (timeInput && saHour !== null) {
            const pad = n => String(n).padStart(2, '0');
            fillInput(timeInput, `${pad(saHour)}:${pad(saMin || 0)}`);
          }

          // Điền Ngày, Tháng, Năm
          const numInputs = document.querySelectorAll('input[type="number"]');
          if (numInputs.length >= 3) {
            if (saDay) fillInput(numInputs[0], saDay);
            if (saMonth) fillInput(numInputs[1], saMonth);
            if (saYear) fillInput(numInputs[2], saYear);
          }

          await wait(300);

          const submitBtn = document.querySelector('button[type="submit"]') || Array.from(document.querySelectorAll('button')).find(b => b.innerText.toLowerCase().includes('lập lá số'));
          if (submitBtn) {
            log("Đang lập lá số...");
            submitBtn.click();
            await wait(1500); // Đợi render
          } else {
            log("Không tìm thấy nút lập lá số.");
          }

        } else {
          // ==================== LỤC HÀO ====================
          log("Đang chọn tab 'Seri Tiền'...");
          const tabBtn = await huntElement('button[onclick*="\'serial\'"], .tab-btn[data-tab="serial"]');
          if (tabBtn) {
            tabBtn.click();
            await huntElement(() => {
              const content = document.querySelector('#tab-serial');
              return content && content.classList.contains('active') ? content : null;
            });
            await wait(isSilent ? 100 : 300);
          }

        // 2. ĐIỀN SERI
        log("Đang điền số Seri...");
        const inputEl = await huntElement('input#serialInput');
        if (inputEl) {
          fillInput(inputEl, serial);
          await wait(isSilent ? 100 : 200);
          if (inputEl.value !== serial) inputEl.value = serial;
          log("Đã điền xong Seri.");
        }

        // 3. ĐIỀN NGÀY GIỜ
        if (saDate || saHour !== null) {
          log("Đang điền ngày giờ...");
          await wait(200);

          if (saDate) {
            const dateInputs = document.querySelectorAll('input[type="date"], input[name*="date"], input[id*="date"]');
            for (const di of dateInputs) { fillInput(di, saDate); log("Điền ngày: " + saDate); break; }
          }

          if (saHour !== null) {
            const hourInputs = document.querySelectorAll('input[type="number"][max="23"], input[name*="hour"], input[id*="hour"], select[name*="hour"], select[id*="hour"]');
            for (const hi of hourInputs) {
              if (hi.tagName === 'SELECT') { hi.value = saHour; hi.dispatchEvent(new Event('change', { bubbles: true })); }
              else { fillInput(hi, saHour); }
              log("Điền giờ: " + saHour); break;
            }
            if (saMin !== null) {
              const minInputs = document.querySelectorAll('input[type="number"][max="59"], input[name*="minute"], input[name*="min"], input[id*="minute"], select[name*="minute"]');
              for (const mi of minInputs) {
                if (mi.tagName === 'SELECT') { mi.value = saMin; mi.dispatchEvent(new Event('change', { bubbles: true })); }
                else { fillInput(mi, saMin); }
                log("Điền phút: " + saMin); break;
              }
            }
          }

          // Fallback datetime-local
          const dtLocal = document.querySelector('input[type="datetime-local"]');
          if (dtLocal && saDate && saHour !== null) {
            const pad = n => String(n).padStart(2, '0');
            fillInput(dtLocal, `${saDate}T${pad(saHour)}:${pad(saMin || 0)}`);
            log("Điền datetime-local.");
          }

          await wait(300);
        }

        await wait(500);

        // 4. BẤM LẬP QUẺ
        log("Đang chuẩn bị lập quẻ...");
        const submitBtn = await huntElement(() => {
          const btn = document.querySelector('button.btn-submit');
          if (!btn) return null;
          const ctrl = document.querySelector('#divination-controls');
          if (ctrl && window.getComputedStyle(ctrl).display === 'none') return null;
          return btn;
        });
        if (submitBtn) { log("Đang Lập quẻ..."); submitBtn.click(); }

        }

        // ==================== CHỜ KẾT QUẢ ====================
        log("Đang chờ kết quả...");
        let resultsFound = false;
        let tuviWaitCount = 0;

        if (isTuVi) {
           window.addEventListener('message', async (e) => {
              if (e.data && e.data.type === 'SA_INTERCEPTED_IMAGE' && !state.sent) {
                  log("Đã chặn được quá trình tải ảnh!");
                  state.sent = true;
                  if (typeof monitorResult !== 'undefined') clearInterval(monitorResult);
                  
                  let dataUrl = e.data.payload;
                  if (dataUrl.startsWith('blob:')) {
                      try {
                          const blob = await fetch(dataUrl).then(r => r.blob());
                          const reader = new FileReader();
                          reader.onloadend = () => {
                              window.parent.postMessage({ type: "SA_RESULT_READY", payload: reader.result }, "*");
                          };
                          reader.readAsDataURL(blob);
                      } catch (err) {
                          log("Lỗi đọc blob: " + err.message);
                      }
                  } else {
                      window.parent.postMessage({ type: "SA_RESULT_READY", payload: dataUrl }, "*");
                  }
              } else if (e.data && e.data.type === 'SA_INTERCEPTED_TEXT' && !state.sent) {
                  log("Đã tóm được chữ (text) từ nút Văn Bản!");
                  state.sent = true;
                  if (typeof monitorResult !== 'undefined') clearInterval(monitorResult);
                  // Báo về cha với type SA_TEXT_READY
                  window.parent.postMessage({ type: "SA_TEXT_READY", payload: e.data.payload }, "*");
              }
           });
        }
        
        const monitorResult = setInterval(async () => {
          if (isTuVi) {
            tuviWaitCount++;
            
            if (!state.sent) {
               if (saCung) {
                 // CHẾ ĐỘ PHI TINH
                 const selects = Array.from(document.querySelectorAll('select'));
                 // Tìm select Cung (thường là select chứa Mệnh, Huynh Đệ...)
                 const cungSelect = selects.find(sel => {
                   return Array.from(sel.options).some(opt => {
                     const text = (opt.textContent || opt.innerText || "").toLowerCase();
                     return text.includes('mệnh') || text.includes('huynh đệ');
                   });
                 });

                 if (cungSelect) {
                   fillSelect(cungSelect, saCung);
                   log("Đã chọn cung: " + saCung);
                   
                   // Chờ DOM cập nhật sau khi chọn Cung
                   setTimeout(() => {
                     const btnPhiTinh = Array.from(document.querySelectorAll('button')).find(b => {
                       const text = (b.textContent || b.innerText || "").toLowerCase();
                       return text.includes('phi tinh');
                     });
                     
                     if (btnPhiTinh && !btnPhiTinh._saClicked) {
                       btnPhiTinh._saClicked = true;
                       log("Phát hiện nút PHI TINH, click!");
                       btnPhiTinh.click();
                     } else if (tuviWaitCount > 12) {
                       log("Chờ quá lâu không thấy nút PHI TINH.");
                     }
                   }, 300); // Đợi 300ms sau khi chọn cung
                 } else if (tuviWaitCount > 10) {
                   log("Chờ quá lâu không thấy Select Cung Vị.");
                 }
               } else {
                 // CHẾ ĐỘ LÁ SỐ GỐC
                 // Ưu tiên tìm nút VĂN BẢN
                 const btnVanBan = Array.from(document.querySelectorAll('button')).find(b => {
                   const text = b.innerText.toLowerCase();
                   return text.includes('văn bản') || text.includes('copy') || text.includes('sao chép');
                 });
                 
                 if (btnVanBan && !btnVanBan._saClicked) {
                   btnVanBan._saClicked = true;
                   log("Phát hiện nút Văn Bản, click để sao chép text!");
                   btnVanBan.click();
                 } else if (tuviWaitCount > 10) {
                   log("Chờ quá lâu không thấy nút Văn Bản.");
                 }
               }
            }
          } else {
            // Lục hào
            const resultImg     = document.querySelector('#imageDisplay img, #canvasContainer canvas, canvas');
            const resultSection = document.querySelector('#resultSection');
            const resultCard    = document.querySelector('#result-display, .card.result-card');

            if ((resultSection && resultSection.classList.contains('visible')) || resultImg) {
              if (!resultsFound) {
                log("Đã có kết quả!");
                resultsFound = true;
                if (mode === 'text' && resultCard) {
                  resultCard.scrollIntoView({ behavior: "smooth", block: "end" });
                }
                setTimeout(() => { clearInterval(monitorResult); log("Hoàn tất!"); }, 1500);
              }

              if (resultImg && !state.sent) {
                state.sent = true;
                try {
                  let dataUrl = "";
                  if (resultImg.tagName === "CANVAS") {
                    dataUrl = resultImg.toDataURL("image/png");
                  } else {
                    if (resultImg.naturalWidth < 50 && !resultImg.src.startsWith("data:")) { state.sent = false; return; }
                    const canvas = document.createElement("canvas");
                    canvas.width = resultImg.naturalWidth || resultImg.width;
                    canvas.height = resultImg.naturalHeight || resultImg.height;
                    canvas.getContext("2d").drawImage(resultImg, 0, 0);
                    dataUrl = canvas.toDataURL("image/png");
                  }
                  window.parent.postMessage({ type: "SA_RESULT_READY", payload: dataUrl }, "*");
                } catch (e) {
                  window.parent.postMessage({ type: "SA_RESULT_READY", payload: resultImg.src || "ready" }, "*");
                }
              }
            }
          }
        }, isSilent ? 600 : 1200);

      } catch (e) { log("Lỗi v8.3: " + e.message); }
    };

    const state = { sent: false };

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('button, .btn');
      if (btn) {
        const txt = (btn.textContent || "").toLowerCase();
        if (txt.includes("văn bản") || txt.includes("tải ảnh") || txt.includes("van ban") || txt.includes("phi tinh")) {
          window.parent.postMessage({ type: "SA_POPUP_CLOSE" }, "*");
        }
      }
    });

    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', runFlow); }
    else { runFlow(); }
})();
