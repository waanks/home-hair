document.addEventListener('DOMContentLoaded', () => {
    // COLE AQUI A SUA URL DO GOOGLE APPS SCRIPT (mantendo as aspas simples)
    const GOOGLE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbz_Ur1D8DmY3jFgCpc5lVbQbmXWRIIIJ2Lgzk1cp04RTvMajWk348VDfgQAYy5BloEc/exec';

    // Número oficial do WhatsApp (com DDI 55 + DDD 79)
    const WHATSAPP_NUMBER = '5579991130692';

    // 1. Atualiza o ano automaticamente no rodapé
    const yearSpan = document.getElementById('year');
    if (yearSpan) {
        yearSpan.textContent = new Date().getFullYear();
    }

    // 2. Controle do Menu Mobile
    const menuToggle = document.getElementById('menu-toggle');
    const navLinks = document.getElementById('nav-links');

    if (menuToggle && navLinks) {
        menuToggle.addEventListener('click', () => {
            navLinks.classList.toggle('active');
        });

        navLinks.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                navLinks.classList.remove('active');
            });
        });
    }

    // 3. Elementos do Sistema de Agendamento com Múltiplos Serviços
    const bookingSection = document.getElementById('agendar');
    const bookingForm = document.getElementById('booking-form');
    const serviceCheckboxes = document.querySelectorAll('input[name="services"]');
    const selectionSummary = document.getElementById('selection-summary');
    const locationSelect = document.getElementById('booking-location');
    const dateInput = document.getElementById('booking-date');
    const slotsContainer = document.getElementById('slots-container');
    const timeInput = document.getElementById('booking-time');
    const feedbackBox = document.getElementById('booking-feedback');
    const submitBtn = document.getElementById('btn-submit-booking');

    // Define data mínima como hoje
    if (dateInput) {
        const today = new Date();
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const dd = String(today.getDate()).padStart(2, '0');
        const todayStr = `${yyyy}-${mm}-${dd}`;
        dateInput.min = todayStr;
        dateInput.value = todayStr;
    }

    // Calcula serviços marcados, duração total e valor estimado
    function getSelectedServicesData() {
        const selected = [];
        let totalDuration = 0;
        let totalPrice = 0;
        let hasConsultItem = false;

        serviceCheckboxes.forEach(cb => {
            if (cb.checked) {
                selected.push(cb.value);
                totalDuration += parseInt(cb.getAttribute('data-duration') || '60', 10);
                totalPrice += parseFloat(cb.getAttribute('data-price') || '0');
                if (cb.getAttribute('data-consult') === 'true') {
                    hasConsultItem = true;
                }
            }
        });

        const selectedLocOption = locationSelect ? locationSelect.options[locationSelect.selectedIndex] : null;
        const locationFee = selectedLocOption ? parseFloat(selectedLocOption.getAttribute('data-fee') || '0') : 0;
        totalPrice += locationFee;

        return {
            names: selected,
            count: selected.length,
            totalDuration,
            totalPrice,
            hasConsultItem,
            locationFee
        };
    }

    function formatDuration(minutes) {
        const h = Math.floor(minutes / 60);
        const m = minutes % 60;
        if (h > 0 && m > 0) return `${h}h${m}min`;
        if (h > 0) return `${h}h`;
        return `${m}min`;
    }

    function updateSummaryUI() {
        if (!selectionSummary) return;
        const info = getSelectedServicesData();

        if (info.count === 0) {
            selectionSummary.style.display = 'none';
            return;
        }

        const priceFormatted = info.totalPrice.toFixed(2).replace('.', ',');
        const priceText = info.hasConsultItem
            ? `R$ ${priceFormatted} + item a consultar`
            : `R$ ${priceFormatted}`;

        const countTag = info.count > 1
            ? `<span class="combo-badge">${info.count} serviços selecionados</span>`
            : '';

        selectionSummary.innerHTML = `
            <div>
                <strong>Tempo total estimado:</strong> ${formatDuration(info.totalDuration)} &nbsp;|&nbsp;
                <strong>Valor total:</strong> ${priceText}
            </div>
            ${countTag}
        `;
        selectionSummary.style.display = 'flex';
    }

    // Ao clicar em um serviço ou item da tabela de valores, rola para a agenda e marca o checkbox correspondente
    const serviceButtons = document.querySelectorAll('.btn-service');
    serviceButtons.forEach(button => {
        button.addEventListener('click', () => {
            const serviceName = button.getAttribute('data-service');
            if (serviceName) {
                serviceCheckboxes.forEach(cb => {
                    if (cb.value === serviceName) {
                        cb.checked = true;
                    }
                });
                updateSummaryUI();
                loadAvailableSlots();
            }
            if (bookingSection) {
                bookingSection.scrollIntoView({ behavior: 'smooth' });
            }
        });
    });

    // Consulta horários disponíveis no Google Agenda considerando a soma do tempo dos serviços
    async function loadAvailableSlots() {
        if (!dateInput || !slotsContainer) return;

        const info = getSelectedServicesData();
        const selectedDate = dateInput.value;
        timeInput.value = '';

        if (info.count === 0) {
            slotsContainer.innerHTML = '<p class="slots-message">Marque pelo menos um serviço acima para carregar os horários livres...</p>';
            return;
        }

        if (!selectedDate) {
            slotsContainer.innerHTML = '<p class="slots-message">Selecione uma data acima para ver os horários disponíveis.</p>';
            return;
        }

        // Verifica se é Domingo (0)
        const [y, m, d] = selectedDate.split('-').map(Number);
        const dayOfWeek = new Date(y, m - 1, d).getDay();
        if (dayOfWeek === 0) {
            slotsContainer.innerHTML = '<p class="slots-message">Não atendemos aos domingos. Por favor, escolha de Segunda a Sábado.</p>';
            return;
        }

        if (!GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL.includes('COLE_AQUI')) {
            slotsContainer.innerHTML = '<p class="slots-message">Configure a URL do Google Apps Script no arquivo script.js para carregar os horários reais.</p>';
            return;
        }

        slotsContainer.innerHTML = `<p class="slots-message"><i class="fas fa-spinner fa-spin"></i> Buscando horários livres para ${formatDuration(info.totalDuration)} de atendimento...</p>`;

        try {
            const url = `${GOOGLE_SCRIPT_URL}?action=slots&date=${encodeURIComponent(selectedDate)}&duration=${encodeURIComponent(info.totalDuration)}`;
            const response = await fetch(url);
            const data = await response.json();

            if (data.status === 'ok') {
                renderSlots(data.slots);
            } else {
                slotsContainer.innerHTML = `<p class="slots-message">Erro ao consultar agenda: ${data.message}</p>`;
            }
        } catch (error) {
            slotsContainer.innerHTML = '<p class="slots-message">Não foi possível conectar com a agenda agora. Tente novamente.</p>';
        }
    }

    function renderSlots(slots) {
        slotsContainer.innerHTML = '';

        if (!slots || slots.length === 0) {
            slotsContainer.innerHTML = '<p class="slots-message">Nenhum horário livre com duração suficiente para essa combinação nesta data. Tente outro dia!</p>';
            return;
        }

        slots.forEach(time => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'slot-btn';
            btn.textContent = time;
            btn.addEventListener('click', () => {
                slotsContainer.querySelectorAll('.slot-btn').forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
                timeInput.value = time;
            });
            slotsContainer.appendChild(btn);
        });
    }

    serviceCheckboxes.forEach(cb => {
        cb.addEventListener('change', () => {
            updateSummaryUI();
            loadAvailableSlots();
        });
    });

    if (locationSelect) {
        locationSelect.addEventListener('change', updateSummaryUI);
    }

    if (dateInput) {
        dateInput.addEventListener('change', loadAvailableSlots);
    }

    // Envia o agendamento para o Google Agenda e abre o WhatsApp com o comprovante
    if (bookingForm) {
        bookingForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const info = getSelectedServicesData();

            if (info.count === 0) {
                showFeedback('Por favor, marque pelo menos um serviço antes de confirmar.', 'error');
                return;
            }

            if (!timeInput.value) {
                showFeedback('Por favor, selecione um dos horários disponíveis antes de confirmar.', 'error');
                return;
            }

            if (!GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL.includes('COLE_AQUI')) {
                showFeedback('Falta inserir a URL do Google Apps Script no arquivo script.js.', 'error');
                return;
            }

            const servicesJoined = info.names.join(' + ');
            const priceFormatted = info.totalPrice.toFixed(2).replace('.', ',');
            const priceSummary = info.hasConsultItem
                ? `R$ ${priceFormatted} (+ item a consultar)`
                : `R$ ${priceFormatted}`;

            const payload = {
                service: servicesJoined,
                duration: info.totalDuration,
                totalPrice: info.totalPrice,
                date: dateInput.value,
                time: timeInput.value,
                name: document.getElementById('booking-name').value.trim(),
                phone: document.getElementById('booking-phone').value.trim(),
                locationType: locationSelect.value,
                bloco: document.getElementById('booking-bloco').value,
                apartamento: document.getElementById('booking-ap').value.trim()
            };

            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Reservando horário na agenda...';
            feedbackBox.style.display = 'none';

            try {
                const response = await fetch(GOOGLE_SCRIPT_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify(payload)
                });
                const result = await response.json();

                if (result.status === 'ok') {
                    const [yy, mm, dd] = payload.date.split('-');
                    const formattedDate = `${dd}/${mm}/${yy}`;

                    showFeedback(`Horário reservado com sucesso para ${formattedDate} às ${payload.time}! Redirecionando para o WhatsApp...`, 'success');

                    const whatsappMsg =
                        `Olá! Acabei de agendar pelo site *Home Hair* 🌸\n\n` +
                        `*Serviço(s):* ${servicesJoined}\n` +
                        `*Duração total:* ${formatDuration(info.totalDuration)}\n` +
                        `*Valor total:* ${priceSummary}\n` +
                        `*Data:* ${formattedDate}\n` +
                        `*Horário:* ${payload.time}\n` +
                        `*Cliente:* ${payload.name}\n` +
                        `*Local:* ${payload.locationType}\n` +
                        `*Condomínio Jardim Cabo Branco:* Bloco ${payload.bloco}, Ap ${payload.apartamento}`;

                    await loadAvailableSlots();

                    setTimeout(() => {
                        window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(whatsappMsg)}`, '_blank');
                    }, 1200);
                } else if (result.status === 'conflict') {
                    showFeedback(result.message, 'error');
                    await loadAvailableSlots();
                } else {
                    showFeedback(`Erro ao agendar: ${result.message}`, 'error');
                }
            } catch (err) {
                showFeedback('Falha de conexão ao salvar na agenda. Verifique sua internet e tente novamente.', 'error');
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="far fa-calendar-check"></i> Confirmar Agendamento na Agenda';
            }
        });
    }

    function showFeedback(message, type) {
        if (!feedbackBox) return;
        feedbackBox.textContent = message;
        feedbackBox.className = `booking-feedback ${type}`;
        feedbackBox.style.display = 'block';
    }

    // 4. Slides Internos dentro de cada Card de Resultado
    const sliders = document.querySelectorAll('.inner-slider');
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    const lightboxVideo = document.getElementById('lightbox-video');
    const lightboxCaption = document.getElementById('lightbox-caption');
    const lightboxClose = document.querySelector('.lightbox-close');

    sliders.forEach(slider => {
        const images = slider.querySelectorAll('.inner-slides img');
        const prevBtn = slider.querySelector('.inner-prev');
        const nextBtn = slider.querySelector('.inner-next');
        const dotsContainer = slider.querySelector('.inner-dots');
        let currentIndex = 0;

        if (images.length <= 1) {
            if (prevBtn) prevBtn.style.display = 'none';
            if (nextBtn) nextBtn.style.display = 'none';
            if (dotsContainer) dotsContainer.style.display = 'none';
        } else {
            images.forEach((_, idx) => {
                const dot = document.createElement('button');
                dot.classList.add('inner-dot');
                if (idx === 0) dot.classList.add('active');
                dot.setAttribute('aria-label', `Foto ${idx + 1}`);
                dot.addEventListener('click', (e) => {
                    e.stopPropagation();
                    showSlide(idx);
                });
                dotsContainer.appendChild(dot);
            });
        }

        const dots = dotsContainer ? dotsContainer.querySelectorAll('.inner-dot') : [];

        function showSlide(index) {
            images[currentIndex].classList.remove('active');
            if (dots[currentIndex]) dots[currentIndex].classList.remove('active');

            currentIndex = (index + images.length) % images.length;

            images[currentIndex].classList.add('active');
            if (dots[currentIndex]) dots[currentIndex].classList.add('active');
        }

        if (prevBtn) {
            prevBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                showSlide(currentIndex - 1);
            });
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                showSlide(currentIndex + 1);
            });
        }

        slider.addEventListener('click', () => {
            const activeImg = images[currentIndex];
            const title = slider.getAttribute('data-title') || '';
            if (activeImg && lightbox) {
                lightboxVideo.style.display = 'none';
                lightboxImg.style.display = 'block';
                lightboxImg.src = activeImg.src;
                lightboxCaption.textContent = title;
                lightbox.style.display = 'flex';
            }
        });
    });

    // 5. Lightbox para os Vídeos abaixo de cada card
    const videoBoxes = document.querySelectorAll('.result-video-box');
    videoBoxes.forEach(box => {
        box.addEventListener('click', () => {
            const video = box.querySelector('video');
            const title = box.getAttribute('data-title') || '';
            if (video && lightbox) {
                lightboxImg.style.display = 'none';
                lightboxVideo.style.display = 'block';
                lightboxVideo.src = video.src;
                lightboxVideo.play();
                lightboxCaption.textContent = title;
                lightbox.style.display = 'flex';
            }
        });
    });

    function closeLightbox() {
        if (lightbox) {
            lightbox.style.display = 'none';
        }
        if (lightboxVideo) {
            lightboxVideo.pause();
            lightboxVideo.src = '';
        }
    }

    if (lightboxClose) {
        lightboxClose.addEventListener('click', closeLightbox);
    }

    if (lightbox) {
        lightbox.addEventListener('click', (e) => {
            if (e.target === lightbox) {
                closeLightbox();
            }
        });
    }
});