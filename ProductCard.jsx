import { Link } from 'react-router-dom';
import { useApp } from '../context.jsx';
import { OFFER, COND } from '../constants.js';

export default function ProductCard({ p }) {
  const { user, favIds, toggleFav, flash } = useApp();
  const fav = favIds.has(p.id);
  return (
    <div className="card product">
      <Link to={`/product/${p.id}`} className="cover">
        {p.coverImageUrl ? <img src={p.coverImageUrl} alt="" loading="lazy" /> : <span className="ph">📘</span>}
      </Link>
      <div className="body">
        <Link to={`/product/${p.id}`}><h3>{p.title}</h3></Link>
        {p.author && <div className="muted">{p.author}</div>}
        <div className="row">
          <span className={`pill ${p.offerType}`}>{OFFER[p.offerType]}</span>
          <span className="muted">{COND[p.itemCondition ?? p.condition]}</span>
          {p.price != null && <b>{p.price} ₪</b>}
        </div>
      </div>
      {user && (
        <button className={`heart ${fav ? 'on' : ''}`} aria-label="مفضلة"
          onClick={() => toggleFav(p.id).catch((e) => flash(e.message, true))}>{fav ? '♥' : '♡'}</button>
      )}
    </div>
  );
}
