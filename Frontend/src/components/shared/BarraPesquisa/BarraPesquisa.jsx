import lupa from '../../../assets/IconsEstoque/lupa.png';
import styles from './BarraPesquisa.module.css';

export default function BarraPesquisa({ rotulo, value, onChange, className = '' }) {
    const classes = [styles.barra, className].filter(Boolean).join(' ');

    return (
        <label className={classes}>
            <img src={lupa} alt="" />
            <input
                className={styles.campo}
                type="search"
                aria-label={rotulo}
                placeholder="Pesquisar..."
                value={value}
                onChange={onChange}
            />
        </label>
    );
}
