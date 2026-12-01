import { getElementByClass, getElementById, getHomePage, openAccountSettings } from './helpers';

export const deleteAllCards = (): void => {
    cy.get('body').then(($body) => {
        const length = Number($body.find('[data-card-count]').attr('data-card-count'));

        for (let i = length - 1; i >= 0; i--) {
            getElementByClass('card').eq(i).contains('Delete').click();
            getElementById('popup-delete-button').click();
        }
    });

    cy.get('body').should(($body) => {
        expect($body.find('.card')).to.have.length(0);
    });
};

export const deleteCardByName = (name: string): void => {
    if (Cypress.env('preprod')) {
        cy.contains('.card', name).contains('Delete').click();
        cy.document().then((document) => {
            getElementById('popup-delete-button').click();
            cy.document({ timeout: 30000 }).should('not.equal', document);
        });
        cy.get('body.js-enabled');
    } else {
        cy.contains('.card', name).within(() => {
            cy.contains('Delete').click();
        });
        getElementById('popup-delete-button').click();
    }
    cy.contains('.card', name).should('not.exist');
};

export const startGlobalSettings = (): void => {
    getHomePage('GS');

    openAccountSettings();
};
