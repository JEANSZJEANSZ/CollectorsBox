<script lang="ts">
	let { data, form } = $props();
</script>

<main>
	{#if data.inviterName}
		<h1>Add {data.inviterName} as a friend?</h1>
		<form method="POST" action="?/accept"><button>Add friend</button></form>
		{#if form?.message}<p role="alert">{form.message}</p>{/if}
	{:else}
		<h1>That invite link has expired or was already used.</h1>
	{/if}
</main>
