function copyCommand(button) {
	const command = button.dataset.copy || button.nextElementSibling.textContent;
	navigator.clipboard.writeText(command).then(() => {
		const original = button.textContent;
		button.textContent = "Copied!";
		setTimeout(() => {
			button.textContent = original;
		}, 1500);
	});
}