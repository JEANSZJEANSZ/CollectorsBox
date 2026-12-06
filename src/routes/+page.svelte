<script lang="ts">
	let { data } = $props();
</script>

<main>
	<h1>Collector's Box</h1>
	<p>Hi {data.user?.displayName}. Your desk is on its way.</p>
	<form method="POST" action="/logout"><button>Log out</button></form>
</main>
