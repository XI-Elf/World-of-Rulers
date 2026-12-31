// Слой геологии на общей карте (кнопка «Г») — только для администратора (автор, 31.12.2026).
// Администратор — тот же, кто модератор форума: private.forum_moderators, ответ forum_me().
// Пока сервер не подтвердил, кнопки нет; вышел или вошёл другой игрок — слой гаснет и проверка идёт заново.
export function mountGeoMode({ view, button, account }) {
  let user = null, ask = 0;
  const set = (on) => { if (view.showGeology !== on) view.setGeology(on); button.classList.toggle('on', on); };
  async function check() {
    const id = account.user?.id ?? null;
    if (id === user) return; // обновился только токен
    user = id;
    const my = ++ask;
    button.hidden = true; set(false);
    if (!id) return;
    try {
      const me = await account.forum.me();
      if (my === ask) button.hidden = me?.moderator !== true;
    } catch { if (my === ask) user = null; /* нет связи — кнопки нет; спросим при следующем обновлении сессии */ }
  }
  button.addEventListener('click', () => { if (!button.hidden) set(!view.showGeology); });
  account.onChange(check);
  return check();
}
