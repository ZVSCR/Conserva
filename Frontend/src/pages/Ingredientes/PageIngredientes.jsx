import PanelIngredientes from "../../components/ingredientes/PanelIngredientes/PanelIngredientes";
import BottomNav from "../../components/shared/BottomNav/BottomNav";
import AppHeader from "../../components/shared/AppHeader/AppHeader";
import "./PageIngredientes.css";

function PageIngredientes() {
    return (
        <div className="ingredientes-page">
            <AppHeader variante="estoque" />
            <PanelIngredientes />
            <BottomNav padronizada />
        </div>
    );
}

export default PageIngredientes;
