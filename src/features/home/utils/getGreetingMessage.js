const GREETINGS = [
    {
        max: 5,
        messages: ["Bonne nuit,", "Toujours là,", "Il est tard,"],
    },
    {
        max: 12,
        messages: ["Bonjour,", "Salut,", "Hello,"],
    },
    {
        max: 18,
        messages: ["Bon aprem,", "Courage,"],
    },
    {
        max: 22,
        messages: ["Bonsoir,", "Bonne soirée,", "Détends-toi,"],
    },
    {
        max: 24,
        messages: ["Bonne nuit,", "Repose-toi,", "Dors bien,"],
    },
];

function getGreetingMessage() {
    const heure = new Date().getHours();
    const tranche = GREETINGS.find(({ max }) => heure < max);
    const messages = tranche.messages;
    const index = Math.floor(Math.random() * messages.length);
    return messages[index];
}

export default getGreetingMessage;

