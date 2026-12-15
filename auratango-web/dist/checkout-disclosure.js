// Make the real enquiry submission explicit before any checkout data is sent.
function checkoutEnquiryDisclosure(){
 return L(
  'Submitting sends your name, email, phone, class/package choice, participant count, preferred date, time and studio to the AuraTango studio team through this website’s request service. The studio uses these details to review and arrange your visit and may send a confirmation email. The enquiry remains in the studio’s records after you close this browser; contact info@auratango.com about retention or deletion. Payments use Stripe sandbox checkout. Use a test payment method; no real money is charged. Your email and order details are shared with Stripe to process the test payment. The studio will confirm your class details.',
  'Wysłanie przekazuje imię i nazwisko, e-mail, telefon, wybrane zajęcia/pakiet, liczbę osób, datę, godzinę i studio zespołowi AuraTango przez serwis zgłoszeń tej strony. Studio używa danych do rozpatrzenia zgłoszenia i ustalenia wizyty; może wysłać potwierdzenie e-mailem. Zgłoszenie pozostaje w dokumentacji studia po zamknięciu przeglądarki. O retencję lub usunięcie danych zapytaj pod info@auratango.com. Płatność odbywa się w trybie testowym Stripe. Użyj testowej metody płatności; prawdziwe pieniądze nie zostaną pobrane. Adres e-mail i szczegóły zamówienia są przekazywane Stripe w celu obsługi płatności testowej. Studio potwierdzi szczegóły zajęć.',
  'При отправке имя, email, телефон, выбранные занятия/абонемент, число участников, дата, время и студия передаются команде AuraTango через сервис заявок сайта. Студия рассматривает заявку и согласует визит; возможно письмо с подтверждением. Заявка остаётся в записях студии после закрытия браузера. По срокам хранения и удалению пишите на info@auratango.com. Оплата проходит в тестовом режиме Stripe. Используйте тестовый способ оплаты: реальные деньги не списываются. Email и данные заказа передаются Stripe для обработки тестовой оплаты. Студия подтвердит детали занятия.',
  'Надсилання передає ім’я, email, телефон, вибрані заняття/абонемент, кількість учасників, дату, час і студію команді AuraTango через сервіс заявок сайту. Студія розглядає заявку й узгоджує візит; можливий лист із підтвердженням. Заявка залишається в записах студії після закриття браузера. Щодо строків зберігання або видалення пишіть на info@auratango.com. Оплата проходить у тестовому режимі Stripe. Використовуйте тестовий спосіб оплати: реальні гроші не списуються. Email і дані замовлення передаються Stripe для обробки тестової оплати. Студія підтвердить деталі заняття.'
 );
}
function showCheckoutDisclosures(){
 const actions=document.querySelectorAll('.trial-registration button[type="submit"],.package-popup button[type="submit"],#trial-pay,#pay-now');
 for(const action of actions){
  if(action.previousElementSibling?.classList.contains('checkout-enquiry-disclosure'))continue;
  const notice=document.createElement('aside');notice.className='checkout-enquiry-disclosure';
  const intro=document.createElement('div');intro.className='checkout-disclosure-intro';
  const heading=document.createElement('h3');heading.textContent=L('A little clarity before you continue','Kilka słów przed kolejnym krokiem','Перед следующим шагом','Перед наступним кроком');intro.append(heading);
  const columns=document.createElement('div');columns.className='checkout-disclosure-columns';
  const facts=[
   [L('Secure Stripe test payment','Bezpieczna płatność testowa Stripe','Безопасная тестовая оплата Stripe','Безпечна тестова оплата Stripe'),venuePaymentText()],
   [L('We’ll arrange the details','Ustalimy szczegóły','Мы согласуем детали','Ми узгодимо деталі'),L('Your details go to the AuraTango team to review your request and arrange your visit. The studio will confirm your class details.','Twoje dane trafiają do zespołu AuraTango, aby rozpatrzyć zgłoszenie i ustalić wizytę. Studio potwierdzi szczegóły zajęć.','Команда AuraTango получит ваши данные, рассмотрит заявку и подтвердит детали занятия.','Команда AuraTango отримає ваші дані, розгляне заявку й підтвердить деталі заняття.')]
  ];
  for(const [title,text] of facts){const block=document.createElement('div'),label=document.createElement('h4'),description=document.createElement('p');label.textContent=title;description.textContent=text;block.append(label,description);columns.append(block);}intro.append(columns);notice.append(intro);
  const details=document.createElement('details');details.className='checkout-disclosure-details';
  const summary=document.createElement('summary');summary.textContent=L('How we use your details','Jak wykorzystujemy Twoje dane','Как мы используем ваши данные','Як ми використовуємо ваші дані');
  const copy=document.createElement('p');copy.textContent=checkoutEnquiryDisclosure();details.append(summary,copy);notice.append(details);
  const link=document.createElement('a');link.href='/privacy';link.target='_blank';link.rel='noopener noreferrer';link.textContent=L('Privacy and retention details ↗','Prywatność i przechowywanie danych ↗','Конфиденциальность и хранение ↗','Конфіденційність і зберігання ↗');details.append(link);
  action.before(notice);
 }
}
new MutationObserver(showCheckoutDisclosures).observe(document.getElementById('app'),{childList:true,subtree:true});
new MutationObserver(showCheckoutDisclosures).observe(document.getElementById('modal-root'),{childList:true,subtree:true});
showCheckoutDisclosures();
