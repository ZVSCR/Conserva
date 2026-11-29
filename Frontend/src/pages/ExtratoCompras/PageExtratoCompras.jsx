import PanelExtratoCompras from "../../components/compras/PanelExtratoCompras/PanelExtratoCompras";
import AppHeader from "../../components/shared/AppHeader/AppHeader";
import BottomNav from "../../components/shared/BottomNav/BottomNav";

function ExtratoCompras(){
    return(
        <div className="extrato-page">
            <AppHeader variante="estoque" />
            <PanelExtratoCompras/>
            <BottomNav padronizada />
        </div>
    );
}

export default ExtratoCompras;
