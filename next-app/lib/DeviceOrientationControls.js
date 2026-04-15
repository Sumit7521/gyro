import {
	Euler,
	MathUtils,
	Quaternion,
	Vector3
} from 'three';

const _zee = new Vector3( 0, 0, 1 );
const _euler = new Euler();
const _q0 = new Quaternion();
const _q1 = new Quaternion( - Math.sqrt( 0.5 ), 0, 0, Math.sqrt( 0.5 ) ); // - PI/2 around the x-axis

class DeviceOrientationControls {

	constructor( object ) {

		this.object = object;
		this.object.rotation.reorder( 'YXZ' );

		this.enabled = true;

		this.deviceOrientation = {};
		this.screenOrientation = 0;

		this.alphaOffset = 0; // radians

		const onDeviceOrientationChangeEvent = ( event ) => {

			this.deviceOrientation = event;

		};

		const onScreenOrientationChangeEvent = () => {

			this.screenOrientation = window.orientation || 0;

		};

		const setObjectQuaternion = function ( quaternion, alpha, beta, gamma, orient ) {

			_euler.set( beta, alpha, - gamma, 'YXZ' ); // 'ZXY' for the device, but 'YXZ' for us

			quaternion.setFromEuler( _euler ); // orient the device

			quaternion.multiply( _q1 ); // camera looks out the back of the device, not the top

			quaternion.multiply( _q0.setFromAxisAngle( _zee, - orient ) ); // adjust for screen orientation

		};

		this.connect = () => {

			onScreenOrientationChangeEvent(); // run once on load

			// iOS 13+ logic handling is executed externally to allow UI interaction

			window.addEventListener( 'orientationchange', onScreenOrientationChangeEvent );
			window.addEventListener( 'deviceorientation', onDeviceOrientationChangeEvent );

			this.enabled = true;

		};

		this.disconnect = () => {

			window.removeEventListener( 'orientationchange', onScreenOrientationChangeEvent );
			window.removeEventListener( 'deviceorientation', onDeviceOrientationChangeEvent );

			this.enabled = false;

		};

		this.update = () => {

			if ( this.enabled === false ) return;

			const device = this.deviceOrientation;

			if ( device ) {

				const alpha = device.alpha ? MathUtils.degToRad( device.alpha ) + this.alphaOffset : 0; // Z

				const beta = device.beta ? MathUtils.degToRad( device.beta ) : 0; // X'

				const gamma = device.gamma ? MathUtils.degToRad( device.gamma ) : 0; // Y''

				const orient = this.screenOrientation ? MathUtils.degToRad( this.screenOrientation ) : 0; // O

				setObjectQuaternion( this.object.quaternion, alpha, beta, gamma, orient );

			}

		};

		this.dispose = () => {

			this.disconnect();

		};

		this.connect();

	}

}

export { DeviceOrientationControls };
