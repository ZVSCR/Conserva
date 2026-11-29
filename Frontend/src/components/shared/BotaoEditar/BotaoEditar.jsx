import iconeEditar from '../../../assets/IconsEstoque/editar.png';
import './BotaoEditar.css';

export default function BotaoEditar({ rotulo, onClick, disabled }) {
    return (
        <button type="button" className="botao-editar" aria-label={rotulo} onClick={onClick} disabled={disabled}>
            <img src={iconeEditar} alt="" />
        </button>
    );
}
