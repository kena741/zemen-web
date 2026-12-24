export type Coordinates = {
	latitude: number;
	longitude: number;
};

type OptionalCoordinates = {
	latitude: number | null;
	longitude: number | null;
};

function distanceKm(point: OptionalCoordinates, origin: Coordinates) {
	if (
		point.latitude == null ||
		point.longitude == null ||
		!Number.isFinite(point.latitude) ||
		!Number.isFinite(point.longitude) ||
		!Number.isFinite(origin.latitude) ||
		!Number.isFinite(origin.longitude) ||
		Math.abs(point.latitude) > 90 ||
		Math.abs(origin.latitude) > 90 ||
		Math.abs(point.longitude) > 180 ||
		Math.abs(origin.longitude) > 180
	) {
		return Number.POSITIVE_INFINITY;
	}

	const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
	const latitudeDelta = toRadians(origin.latitude - point.latitude);
	const longitudeDelta = toRadians(origin.longitude - point.longitude);
	const haversine =
		Math.sin(latitudeDelta / 2) ** 2 +
		Math.cos(toRadians(point.latitude)) *
			Math.cos(toRadians(origin.latitude)) *
			Math.sin(longitudeDelta / 2) ** 2;

	return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, haversine)));
}

export function sortByDistance<T extends OptionalCoordinates>(
	items: readonly T[],
	origin: Coordinates,
): T[] {
	return [...items].sort(
		(a, b) => distanceKm(a, origin) - distanceKm(b, origin),
	);
}
