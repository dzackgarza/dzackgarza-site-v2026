window.RevealNotes = (function() {

	function slideNotes() {

		var slideElement = window.Reveal.getCurrentSlide(),
			notesElement = slideElement.querySelector( 'aside.notes' ),
			fragmentElement = slideElement.querySelector( '.current-fragment' );

		var messageData = {
			namespace: 'reveal-notes',
			type: 'state',
			notes: '',
			markdown: false,
			whitespace: 'normal',
			state: window.Reveal.getState()
		};
		if( slideElement.hasAttribute( 'data-notes' ) ) {
			messageData.notes = slideElement.getAttribute( 'data-notes' );
			messageData.whitespace = 'pre-wrap';
		}

		if( fragmentElement ) {
			var fragmentNotes = fragmentElement.querySelector( 'aside.notes' );
			if( fragmentNotes ) {
				notesElement = fragmentNotes;
			}
			else if( fragmentElement.hasAttribute( 'data-notes' ) ) {
				messageData.notes = fragmentElement.getAttribute( 'data-notes' );
				messageData.whitespace = 'pre-wrap';
				notesElement = null;
			}
		}

		if( notesElement ) {
			messageData.notes = notesElement.innerHTML;
			messageData.markdown = typeof notesElement.getAttribute( 'data-markdown' ) === 'string';
		}
		return messageData;
	}

	function openNotes( notesFilePath ) {

		if( !notesFilePath ) {
			var jsFileLocation = document.querySelector('script[src$="notes.js"]').src;
			jsFileLocation = jsFileLocation.replace(/notes\.js(\?.*)?$/, '');
			notesFilePath = jsFileLocation + 'notes.html';
		}

		var notesPopup = window.open( notesFilePath, 'reveal.js - Notes', 'width=1100,height=700' );
		notesPopup.Reveal = window.Reveal;

		function connect() {

			var connectInterval = setInterval( function() {
				notesPopup.postMessage( JSON.stringify( {
					namespace: 'reveal-notes',
					type: 'connect',
					url: window.location.protocol + '//' + window.location.host + window.location.pathname + window.location.search,
					state: window.Reveal.getState()
				} ), '*' );
			}, 500 );

			window.addEventListener( 'message', function( event ) {
				var data = JSON.parse( event.data );
				if( data && data.namespace === 'reveal-notes' && data.type === 'connected' ) {
					clearInterval( connectInterval );
					onConnected();
				}
			} );
		}

		function post() {
			notesPopup.postMessage( JSON.stringify( slideNotes() ), '*' );
		}

		function onConnected() {

			window.Reveal.addEventListener( 'slidechanged', post );
			window.Reveal.addEventListener( 'fragmentshown', post );
			window.Reveal.addEventListener( 'fragmenthidden', post );
			window.Reveal.addEventListener( 'overviewhidden', post );
			window.Reveal.addEventListener( 'overviewshown', post );
			window.Reveal.addEventListener( 'paused', post );
			window.Reveal.addEventListener( 'resumed', post );
			post();

		}

		connect();

	}

	if( !/receiver/i.test( window.location.search ) ) {

		if( window.location.search.match( /[?&]notes/gi ) !== null ) {
			openNotes();
		}

		document.addEventListener( 'keydown', function( event ) {

			if ( document.querySelector( ':focus' ) !== null || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey ) return;
			if ( window.Reveal.getConfig().keyboard === false ) return;

			if( event.keyCode === 83 ) {
				event.preventDefault();
				openNotes();
			}
		}, false );
		if( window.Reveal ) window.Reveal.registerKeyboardShortcut( 'S', 'Speaker notes view' );

	}

	return { open: openNotes };

})();
