-- Execute antes de implantar a API que grava preços unitários com precisão ampliada.
BEGIN;

ALTER TABLE item
    ALTER COLUMN valor_unitario TYPE NUMERIC(19, 10)
    USING valor_unitario::NUMERIC(19, 10);

COMMIT;
