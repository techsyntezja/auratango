// Make the real enquiry submission explicit before any checkout data is sent.
function checkoutEnquiryDisclosure(){
 return L(
  'Submitting sends your name, email, phone, class/package choice, participant count, preferred date, time and studio to the AuraTango studio team through this website’s request service. The studio uses these details to review and arrange your visit and may send a confirmation email. The enquiry remains in the studio’s records after you close this browser; contact info@auratango.com about retention or deletion. No money is collected and your place is not confirmed by this payment preview.',
  'Wysłanie przekazuje imię i nazwisko, e-mail, telefon, wybrane zajęcia/pakiet, liczbę osób, datę, godzinę i studio zespołowi AuraTango przez serwis zgłoszeń tej strony. Studio używa danych do rozpatrzenia zgłoszenia i ustalenia wizyty; może wysłać potwierdzenie e-mailem. Zgłoszenie pozostaje w dokumentacji studia po zamknięciu przeglądarki. O retencję lub usunięcie danych zapytaj pod info@auratango.com. Podgląd płatności nie pobiera pieniędzy ani nie potwierdza miejsca.',
  'При отправке имя, email, телефон, выбранные занятия/абонемент, число участников, дата, время и студия передаются команде AuraTango через сервис заявок сайта. Студия рассматривает заявку и согласует визит; возможно письмо с подтверждением. Заявка остаётся в записях студии после закрытия браузера. По срокам хранения и удалению пишите на info@auratango.com. Демонстрация оплаты не списывает деньги и не подтверждает место.',
  'Надсилання передає ім’я, email, телефон, вибрані заняття/абонемент, кількість учасників, дату, час і студію команді AuraTango через сервіс заявок сайту. Студія розглядає заявку й узгоджує візит; можливий лист із підтвердженням. Заявка залишається в записах студії після закриття браузера. Щодо строків зберігання або видалення пишіть на info@auratango.com. Перегляд оплати не списує коштів і не підтверджує місце.'
 );
}
function showCheckoutDisclosures(){
 const actions=document.querySelectorAll('.trial-registration button[type="submit"],.package-popup button[type="submit"],#trial-pay,#pay-now');
 for(const action of actions){
  if(action.previousElementSibling?.classList.contains('checkout-enquiry-disclosure'))continue;
  const notice=document.createElement('aside');notice.className='notice checkout-enquiry-disclosure';
  const copy=document.createElement('p');copy.textContent=checkoutEnquiryDisclosure();notice.append(copy);
  const link=document.createElement('a');link.href='/privacy';link.target='_blank';link.rel='noopener';link.textContent=L('Privacy and retention details','Prywatność i przechowywanie danych','Конфиденциальность и хранение','Конфіденційність і зберігання');notice.append(link);
  action.before(notice);
 }
}
new MutationObserver(showCheckoutDisclosures).observe(document.getElementById('app'),{childList:true,subtree:true});
new MutationObserver(showCheckoutDisclosures).observe(document.getElementById('modal-root'),{childList:true,subtree:true});
showCheckoutDisclosures();
